#!/usr/bin/env bash
# the service holds the operations lock and supplies ops.env as the environment
set -euo pipefail
umask 077
output=$(mktemp /tmp/cinexplorer-maintenance.XXXXXX)
finish() {
    status=$?
    trap - EXIT
    set +e
    if ((status != 0)); then
        tail -n 20 "$output" >&2
        if [[ -n ${MAINTENANCE_PING_URL:-} ]]; then
            tail -n 20 "$output" | curl --fail --silent --show-error \
                --connect-timeout 10 --max-time 30 --data-binary @- "${MAINTENANCE_PING_URL%/}/fail"
        fi
    fi
    rm -f "$output"
    exit "$status"
}
trap finish EXIT
: "${MAINTENANCE_PING_URL:?MAINTENANCE_PING_URL must be set}"
cd /opt/cinexplorer/repo/infrastructure
compose() { docker compose -f docker-compose.prod.yml --env-file /opt/cinexplorer/prod.env "$@"; }

clean_deploy_images() {
    local history_file=/opt/cinexplorer/deploy-history.log
    [[ -s $history_file ]] || return 0
    local history revision tag
    local -A retained_tags=()
    history=$(tac -- "$history_file") || return 1
    while read -r _ _ _ _ revision tag; do
        if [[ ! $revision =~ ^[0-9a-f]{40}$ || $tag != "sha-${revision:0:7}" ]]; then
            printf 'Could not read a deploy version from deployment history.\n' >&2
            return 1
        fi
        retained_tags["$tag"]=1
        if ((${#retained_tags[@]} == 3)); then
            break
        fi
    done <<< "$history"

    local container_list used_images='' images repository image failed=0
    local -a containers
    container_list=$(docker container ls --all --quiet --no-trunc) || return 1
    if [[ -n $container_list ]]; then
        mapfile -t containers <<< "$container_list"
        used_images=$(docker container inspect --format '{{.Image}}' "${containers[@]}") || return 1
    fi
    images=$(docker image ls --no-trunc --format '{{.Repository}} {{.Tag}} {{.ID}}') || return 1
    while read -r repository tag image; do
        case "$repository" in
            ghcr.io/andrewrcr/cinexplorer-backend|ghcr.io/andrewrcr/cinexplorer-web) ;;
            *) continue ;;
        esac
        [[ $tag =~ ^sha-[0-9a-f]{7}$ && -z ${retained_tags[$tag]+kept} ]] || continue
        if grep -Fqx -- "$image" <<< "$used_images"; then continue; fi
        if ! docker image rm --no-prune "$repository:$tag" >/dev/null; then
            printf 'Could not remove deployment image %s:%s.\n' "$repository" "$tag" >&2
            failed=1
        fi
    done <<< "$images"
    return "$failed"
}

clean_deploy_logs() {
    local status_name='^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{7}\.[[:alnum:]]{6}\.status$'
    local now modified result status_file log failed=0
    now=$(date +%s) || return 1
    for status_file in /opt/cinexplorer/deploy-logs/*.status; do
        [[ -f $status_file && ! -L $status_file && ${status_file##*/} =~ $status_name ]] || continue
        if ! modified=$(stat -c %Y -- "$status_file") || ! result=$(cat -- "$status_file"); then
            failed=1
            continue
        fi
        [[ $result =~ ^(0|[1-9][0-9]{0,2})$ ]] || continue
        ((result <= 255)) || continue
        ((now - modified >= 30 * 24 * 60 * 60)) || continue
        log=${status_file%.status}
        [[ ! -L $log && ( ! -e $log || -f $log ) ]] || continue
        if ! rm -f -- "$log" || ! rm -f -- "$status_file"; then
            failed=1
        fi
    done
    return "$failed"
}

printf 'Cleaning expired refresh tokens.\n'
printf 'Expired-token cleanup:\n' > "$output"
compose exec -T backend python manage.py flushexpiredtokens >> "$output" 2>&1

printf 'Cleaning expired sessions.\n'
printf 'Expired-session cleanup:\n' > "$output"
compose exec -T backend python manage.py clearsessions >> "$output" 2>&1

printf 'Refreshing stored movie cards.\n'
printf 'Movie-card refresh:\n' > "$output"
compose exec -T backend python manage.py refresh_movie_cards >> "$output" 2>&1
cat "$output"

printf 'Removing old deployment images and logs.\n'
printf 'Deployment cleanup:\n' > "$output"
cleanup_failed=0
clean_deploy_images >> "$output" 2>&1 || cleanup_failed=1
clean_deploy_logs >> "$output" 2>&1 || cleanup_failed=1
((cleanup_failed == 0)) || exit "$cleanup_failed"

printf 'Reporting maintenance success.\n'
printf 'Maintenance heartbeat:\n' > "$output"
curl --fail --silent --show-error --connect-timeout 10 --max-time 30 \
    "$MAINTENANCE_PING_URL" >> "$output" 2>&1
