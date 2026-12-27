#!/bin/zsh -f
set -eu
cd "${0:A:h}/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
print 'Business Craft Guide • Local setup'
print '1   Zoom Server-to-Server OAuth'
print '2   JazzCash Sandbox only'
print 'Enter with no value cancels. No money will be transferred.'
read -r 'choice?Select 1 or 2: '
case "$choice" in
  1) service=zoom; fields=('Account ID' 'Client ID' 'Client Secret' 'Host user ID or email') ;;
  2) service=jazzcash; fields=('Sandbox Merchant ID' 'Sandbox API Password (never your PIN)' 'Integrity Salt') ;;
  *) exit 0 ;;
esac
print 'All entries are hidden. Paste one at a time and press Enter.'
values=()
for field in "${fields[@]}"; do
  read -rs "entry?$field: "
  print
  [[ -n "$entry" ]] || exit 0
  values+=("$entry")
done
printf '%s\0' "${values[@]}" | node scripts/connect-booking.mjs "$service"
