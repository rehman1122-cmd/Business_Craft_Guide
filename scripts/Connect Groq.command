#!/bin/zsh -f
set -eu
cd "${0:A:h}/.."
if ! command -v node >/dev/null; then
  print 'Open this file from a terminal with Node.js installed.'
  exit 1
fi
print 'Business Craft Guide • Groq setup'
print 'Create your own key at https://console.groq.com/keys'
print 'Your key will be hidden. Press Enter without a key to cancel.'
read -rs 'key?Paste your Groq key here and press Enter: '
print
[[ -n "$key" ]] || exit 0
print -rn -- "$key" | node scripts/connect-groq.mjs
unset key
