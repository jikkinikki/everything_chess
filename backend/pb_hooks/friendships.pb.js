/// <reference path="../pb_data/types.d.ts" />

// Two people have at most one friendship between them. The unique index on (sender, recipient) only
// stops the same request twice; this also stops one the other way round. Someone who was sent a request
// accepts it instead.
onRecordCreateRequest((e) => {
  const sender = e.record.getString('sender')
  const recipient = e.record.getString('recipient')

  const existing = e.app.countRecords(
    'friendships',
    $dbx.or($dbx.hashExp({ sender, recipient }), $dbx.hashExp({ sender: recipient, recipient: sender })),
  )
  if (existing > 0) throw new BadRequestError('You are already friends, or a friend request is already waiting.')

  e.next()
}, 'friendships')
