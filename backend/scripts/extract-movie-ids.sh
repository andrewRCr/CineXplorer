#!/bin/bash
# extract-movie-ids.sh - extract movie IDs from URLs, output as comma-separated list
#
# usage:
#   bash extract-movie-ids.sh urls.txt           # from file
#   bash extract-movie-ids.sh                    # paste directly, Ctrl+D when done
#   printf '%s\n' 'https://localhost:8444/movie/197644' | bash extract-movie-ids.sh
# to read from a clipboard, pipe the output of your clipboard reader into the script
#
# example:
#   input:  https://localhost:8444/movie/197644?from=browse
#   output: 197644
#
#   multiple URLs become comma-separated: 197644,123456,789012

# extract IDs using portable grep + sed (works on GNU and BSD/macOS)
ids=$(grep -oE '/movie/[0-9]+' "$@" | sed 's#/movie/##' | paste -sd,)

if [ -z "$ids" ]; then
    echo "No movie IDs found in input" >&2
    exit 1
fi

echo "$ids"
