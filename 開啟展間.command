#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! curl -fsS http://127.0.0.1:4271/ -o /dev/null; then
  npm start &
  server=$!
  for try in {1..40}; do
    sleep 0.5
    if curl -fs http://127.0.0.1:4271/ -o /dev/null; then break; fi
  done
fi
open http://127.0.0.1:4271/
if [[ -n "$server" ]]; then wait "$server"; fi
