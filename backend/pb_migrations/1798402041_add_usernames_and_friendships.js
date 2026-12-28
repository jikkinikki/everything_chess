/// <reference path="../pb_data/types.d.ts" />

// Lets people find each other by username and become friends.
//
// - Every user gets a unique username, which they can also log in with. Usernames are lowercase, so
//   "Magnus" and "magnus" cannot both exist and nobody has to remember how a name was capitalised.
// - Signed-in users may see other users, so they can look up a friend. PocketBase still hides each
//   user's email from everyone but themselves.
// - A friendship is a request from a sender to a recipient that the recipient accepts. Either of them
//   can delete it: to cancel or decline the request, or to stop being friends.

const USERNAME_PATTERN = '^[a-z0-9_]{3,20}$'

const SIGNED_IN = '@request.auth.id != ""'
const IS_EITHER_FRIEND = `${SIGNED_IN} && (sender = @request.auth.id || recipient = @request.auth.id)`

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')

    users.fields.add(
      new TextField({ name: 'username', required: true, min: 3, max: 20, pattern: USERNAME_PATTERN, presentable: true }),
    )
    app.save(users)

    // Users made before usernames existed get one from their email. This comes before the unique index,
    // which could not be made while they all had the same empty username.
    const taken = new Set()
    for (const user of app.findAllRecords('users')) {
      const fromEmail = user.getString('email').split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16)
      const base = fromEmail.length >= 3 ? fromEmail : 'player'
      let username = base
      for (let n = 2; taken.has(username) || app.countRecords('users', $dbx.hashExp({ username })) > 0; n++) {
        username = base + n
      }
      taken.add(username)
      user.set('username', username)
      app.save(user)
    }

    users.addIndex('idx_users_username', true, 'username', '')
    users.passwordAuth.identityFields = ['email', 'username']
    users.listRule = SIGNED_IN
    users.viewRule = SIGNED_IN
    app.save(users)

    const friendships = new Collection({
      type: 'base',
      name: 'friendships',
      fields: [
        { name: 'sender', type: 'relation', required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
        { name: 'recipient', type: 'relation', required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
        { name: 'status', type: 'select', required: true, maxSelect: 1, values: ['pending', 'accepted'] },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      // A request the other way round is refused by pb_hooks/friendships.pb.js.
      indexes: ['CREATE UNIQUE INDEX `idx_friendships_pair` ON `friendships` (`sender`, `recipient`)'],
      listRule: IS_EITHER_FRIEND,
      viewRule: IS_EITHER_FRIEND,
      // Only as yourself, not to yourself, and only as a request.
      createRule: `${SIGNED_IN} && @request.body.sender = @request.auth.id && @request.body.recipient != @request.auth.id && @request.body.status = "pending"`,
      // The only change allowed is the recipient accepting.
      updateRule: `${SIGNED_IN} && recipient = @request.auth.id && status = "pending" && @request.body.status = "accepted" && @request.body.sender:isset = false && @request.body.recipient:isset = false`,
      deleteRule: IS_EITHER_FRIEND,
    })
    app.save(friendships)
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('friendships'))

    const users = app.findCollectionByNameOrId('users')
    users.fields.removeByName('username')
    users.removeIndex('idx_users_username')
    users.passwordAuth.identityFields = ['email']
    users.listRule = 'id = @request.auth.id'
    users.viewRule = 'id = @request.auth.id'
    app.save(users)
  },
)
