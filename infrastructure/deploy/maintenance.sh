#!/usr/bin/env bash
# the service holds the operations lock and supplies ops.env as the environment
set -euo pipefail
umask 077
scratch=$(mktemp -d /tmp/cinexplorer-maintenance.XXXXXX)
output=$scratch/output
cleanup_due=false
finish() {
    status=$?
    trap - EXIT
    set +e
    if "$cleanup_due" && ! clean_deployments > "$scratch/cleanup-output" 2>&1; then
        cat "$scratch/cleanup-output" >&2
    fi
    if ((status != 0)); then
        tail -n 20 "$output" >&2
        if [[ -n ${MAINTENANCE_PING_URL:-} ]]; then
            tail -n 20 "$output" | curl --fail --silent --show-error \
                --connect-timeout 10 --max-time 30 --data-binary @- "${MAINTENANCE_PING_URL%/}/fail"
        fi
    fi
    rm -f -- "$scratch"/*
    rmdir -- "$scratch"
    exit "$status"
}
trap finish EXIT
: "${MAINTENANCE_PING_URL:?MAINTENANCE_PING_URL must be set}"
cd /opt/cinexplorer/repo/infrastructure
compose() { docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env "$@"; }

clean_deploy_images() {
    local history_file=/opt/cinexplorer/deploy-history.log
    [[ -s $history_file ]] || return 0
    local revision tag records record
    local -A retained_tags=()
    tac -- "$history_file" > "$scratch/history" || return 1
    # a failed read must not be mistaken for the end of a short history
    records=$(wc -l < "$scratch/history") || return 1
    for ((record=0; record < records; record++)); do
        if ! read -r _ _ _ _ revision tag; then
            printf 'Could not read the complete deployment history.\n' >&2
            return 1
        fi
        if [[ ! $revision =~ ^[0-9a-f]{40}$ || $tag != "sha-${revision:0:7}" ]]; then
            printf 'Could not read a deploy version from deployment history.\n' >&2
            return 1
        fi
        retained_tags["$tag"]=1
        if ((${#retained_tags[@]} == 3)); then
            break
        fi
    done < "$scratch/history" || return 1
    if (("${#retained_tags[@]}" == 0)); then
        printf 'Could not confirm retained deployment versions.\n' >&2
        return 1
    fi

    local image_id='^sha256:[0-9a-f]{64}$'
    local inventory_end=$scratch/end-of-inventory
    local container repository image reference lookup failed=0
    local -a containers=() used_images removal_candidates=()
    docker container ls --all --quiet --no-trunc > "$scratch/containers" || return 1
    printf '%s\n' "$inventory_end" >> "$scratch/containers" || return 1
    while true; do
        if ! IFS= read -r container; then
            printf 'Could not read the complete container list.\n' >&2
            return 1
        fi
        [[ $container == "$inventory_end" ]] && break
        containers+=("$container")
    done < "$scratch/containers" || return 1
    : > "$scratch/used-images" || return 1
    if (("${#containers[@]}" > 0)); then
        docker container inspect --format '{{.Image}}' "${containers[@]}" > "$scratch/used-images" || return 1
        mapfile -t used_images < "$scratch/used-images" || return 1
        if (("${#used_images[@]}" != "${#containers[@]}")); then
            printf 'Could not confirm container image references.\n' >&2
            return 1
        fi
        for image in "${used_images[@]}"; do
            if [[ ! $image =~ $image_id ]]; then
                printf 'Could not confirm container image references.\n' >&2
                return 1
            fi
        done
    fi
    docker image ls --no-trunc --format '{{.Repository}} {{.Tag}} {{.ID}}' > "$scratch/images" || return 1
    printf '%s\n' "$inventory_end" >> "$scratch/images" || return 1
    while true; do
        if ! read -r repository tag image; then
            printf 'Could not read the complete deployment image list.\n' >&2
            return 1
        fi
        [[ $repository == "$inventory_end" && -z $tag ]] && break
        case "$repository" in
            ghcr.io/andrewrcr/cinexplorer-backend|ghcr.io/andrewrcr/cinexplorer-web) ;;
            *) continue ;;
        esac
        [[ $tag =~ ^sha-[0-9a-f]{7}$ && -z ${retained_tags[$tag]+kept} ]] || continue
        if [[ ! $image =~ $image_id ]]; then
            printf 'Could not confirm deployment image ID for %s:%s.\n' "$repository" "$tag" >&2
            return 1
        fi
        if grep -Fqx -- "$image" "$scratch/used-images"; then
            continue
        else
            lookup=$?
            if ((lookup != 1)); then
                printf 'Could not check container references for %s:%s.\n' "$repository" "$tag" >&2
                return 1
            fi
        fi
        removal_candidates+=("$repository:$tag")
    done < "$scratch/images" || return 1

    for reference in "${removal_candidates[@]}"; do
        if ! docker image rm --no-prune "$reference" >/dev/null; then
            printf 'Could not remove deployment image %s.\n' "$reference" >&2
            failed=1
        fi
    done
    return "$failed"
}

clean_deploy_logs() {
    local status_name='^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{7}\.[[:alnum:]]{6}\.status$'
    local now modified result comparison status_file log failed=0
    now=$(date +%s) || return 1
    find -H /opt/cinexplorer/deploy-logs -maxdepth 1 -type f -name '*.status' -print0 |
        sort -z > "$scratch/status-files" || return 1
    # an empty record marks the end because every path from find is nonempty
    printf '\0' >> "$scratch/status-files" || return 1
    while true; do
        if ! IFS= read -r -d '' status_file; then
            printf 'Could not read the complete deploy log list.\n' >&2
            return 1
        fi
        [[ -n $status_file ]] || break
        [[ -f $status_file && ! -L $status_file && ${status_file##*/} =~ $status_name ]] || continue
        if ! modified=$(stat -c %Y -- "$status_file"); then
            failed=1
            continue
        fi
        ((now - modified >= 30 * 24 * 60 * 60)) || continue
        if ! cat -- "$status_file" > "$scratch/status"; then
            failed=1
            continue
        fi
        if result=$(grep -a -m 1 -E '^(0|[1-9][0-9]{0,2})$' "$scratch/status"); then
            ((result <= 255)) || continue
        else
            comparison=$?
            if ((comparison != 1)); then
                printf 'Could not verify deployment status %s.\n' "$status_file" >&2
                failed=1
            fi
            continue
        fi
        # verify that the complete record is exactly one newline-terminated exit code
        printf '%s\n' "$result" > "$scratch/expected-status" || return 1
        if cmp -s "$scratch/expected-status" "$scratch/status"; then
            log=${status_file%.status}
        else
            comparison=$?
            if ((comparison != 1)); then
                printf 'Could not verify deployment status %s.\n' "$status_file" >&2
                failed=1
            fi
            continue
        fi
        [[ ! -L $log && ( ! -e $log || -f $log ) ]] || continue
        if ! rm -f -- "$log" || ! rm -f -- "$status_file"; then
            failed=1
        fi
    done < "$scratch/status-files" || return 1
    return "$failed"
}

clean_deployments() {
    local failed=0
    printf 'Deployment cleanup:\n'
    clean_deploy_images || failed=1
    clean_deploy_logs || failed=1
    return "$failed"
}

# a failed application task leaves cleanup to the exit handler
cleanup_due=true
printf 'Cleaning expired refresh tokens.\n'
printf 'Expired-token cleanup:\n' > "$output"
compose exec -T backend python manage.py flushexpiredtokens >> "$output" 2>&1

printf 'Cleaning expired sessions.\n'
printf 'Expired-session cleanup:\n' > "$output"
compose exec -T backend python manage.py clearsessions >> "$output" 2>&1

# before every slower step, since a failed step skips the rest and visitors are told the day
printf 'Deleting ended demo accounts.\n'
printf 'Demo deletion:\n' > "$output"
compose exec -T backend python manage.py delete_demos >> "$output" 2>&1
cat "$output"

printf 'Deleting accounts that never verified their email address.\n'
printf 'Never-verified account deletion:\n' > "$output"
compose exec -T backend python manage.py delete_unverified_accounts >> "$output" 2>&1
cat "$output"

printf 'Refreshing stored movie cards.\n'
printf 'Movie-card refresh:\n' > "$output"
compose exec -T backend python manage.py refresh_movie_cards >> "$output" 2>&1
cat "$output"

printf 'Removing old deployment images and logs.\n'
cleanup_due=false
clean_deployments > "$output" 2>&1

printf 'Reporting maintenance success.\n'
printf 'Maintenance heartbeat:\n' > "$output"
curl --fail --silent --show-error --connect-timeout 10 --max-time 30 \
    "$MAINTENANCE_PING_URL" >> "$output" 2>&1
