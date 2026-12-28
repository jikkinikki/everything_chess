import { computed, ref, shallowRef, watch } from 'vue'
import { ClientResponseError, type RecordModel } from 'pocketbase'
import { useAuth } from '@/composables/useAuth'
import { errorMessageFor, pb } from '@/lib/pocketbase'

/** Another user, as everyone signed in may see them. */
export interface Player {
  id: string
  username: string
}

/** Where the signed-in user stands with someone: friends, or a request one of them sent the other. */
export type FriendStatus = 'friends' | 'received' | 'sent'

export interface Friendship {
  id: string
  status: FriendStatus
  /** The one who is not the signed-in user. */
  otherPlayer: Player
}

/** Thrown by the actions, with a message that can be shown to the user as it is. */
export class FriendsError extends Error {}

const MAX_SEARCH_RESULTS = 10

const friendshipsCollection = () => pb.collection('friendships')

const { user } = useAuth()

// One list for the whole app, so the header's request count and the friends popup always agree.
const friendships = shallowRef<Friendship[]>([])
const loadError = ref<string | null>(null)

/** Each load gets a number, so one that finishes after a newer one has started is ignored. */
let latestLoad = 0

async function load(): Promise<void> {
  const thisLoad = ++latestLoad
  const me = user.value
  if (!me) {
    friendships.value = []
    return
  }
  try {
    // requestKey: null, so the SDK does not cancel this load when another one starts.
    const records = await friendshipsCollection().getFullList({ expand: 'sender,recipient', requestKey: null })
    if (thisLoad !== latestLoad) return
    friendships.value = records.flatMap((record) => toFriendship(record, me.id) ?? [])
    loadError.value = null
  } catch (error) {
    if (thisLoad === latestLoad) loadError.value = errorMessageFor(error, 'Could not load your friends.')
  }
}

function toFriendship(record: RecordModel, myId: string): Friendship | null {
  const iSentIt = record.sender === myId
  const otherRecord: RecordModel | undefined = iSentIt ? record.expand?.recipient : record.expand?.sender
  if (!otherRecord) return null
  const status = record.status === 'accepted' ? 'friends' : iSentIt ? 'sent' : 'received'
  return { id: record.id, status, otherPlayer: toPlayer(otherRecord) }
}

function toPlayer(record: RecordModel): Player {
  return { id: record.id, username: record.username ?? '' }
}

// PocketBase tells a signed-in user about every change to their friendships as it happens, so a request
// sent to them, or an answer to theirs, shows up without reloading the page.
let stopListening: (() => Promise<void>) | null = null

watch(
  () => user.value?.id,
  async (userId) => {
    friendships.value = []
    loadError.value = null
    const stop = stopListening
    stopListening = null
    await stop?.().catch(() => {})
    if (!userId) return void load()

    void load()
    try {
      const unsubscribe = await friendshipsCollection().subscribe('*', () => void load())
      // Someone else may have signed in while this was subscribing.
      if (user.value?.id === userId) stopListening = unsubscribe
      else await unsubscribe()
    } catch {
      // Without live updates the list is still loaded each time the friends popup opens.
    }
  },
  { immediate: true },
)

/** Players whose username contains `query`, apart from the signed-in user. */
async function searchPlayers(query: string): Promise<Player[]> {
  const me = user.value
  if (!me) return []
  try {
    const result = await pb.collection('users').getList(1, MAX_SEARCH_RESULTS, {
      filter: pb.filter('username ~ {:query} && id != {:me}', { query, me: me.id }),
      sort: 'username',
      // A newer search cancels one still running, whose results would be out of date.
      requestKey: 'player-search',
    })
    return result.items.map(toPlayer)
  } catch (error) {
    if (error instanceof ClientResponseError && error.isAbort) throw error
    throw new FriendsError(errorMessageFor(error, 'Could not search for players.'))
  }
}

async function sendRequest(player: Player): Promise<void> {
  const me = user.value
  if (!me) return
  await sendAndReload(
    () => friendshipsCollection().create({ sender: me.id, recipient: player.id, status: 'pending' }),
    'Could not send the friend request. Maybe one is already waiting.',
  )
}

async function accept(friendship: Friendship): Promise<void> {
  await sendAndReload(() => friendshipsCollection().update(friendship.id, { status: 'accepted' }), 'Could not accept the request.')
}

/** Declines or cancels a request, or ends a friendship. */
async function remove(friendship: Friendship): Promise<void> {
  await sendAndReload(() => friendshipsCollection().delete(friendship.id), 'Could not remove this.')
}

/** Every action reloads the list afterwards, also when it fails, as the list may be what was out of date. */
async function sendAndReload(request: () => Promise<unknown>, refused: string): Promise<void> {
  try {
    await request()
  } catch (error) {
    throw new FriendsError(errorMessageFor(error, refused))
  } finally {
    await load()
  }
}

/** The signed-in user's friends and requests, and what they can do with them. The same everywhere. */
export function useFriends() {
  const byStatus = (status: FriendStatus) =>
    computed(() =>
      friendships.value
        .filter((friendship) => friendship.status === status)
        .sort((a, b) => a.otherPlayer.username.localeCompare(b.otherPlayer.username)),
    )

  return {
    friends: byStatus('friends'),
    /** Requests sent to the signed-in user, waiting for their answer. */
    requestsReceived: byStatus('received'),
    /** Requests the signed-in user sent, waiting for the other's answer. */
    requestsSent: byStatus('sent'),
    loadError,
    /** The friendship or request between the signed-in user and a player, if there is one. */
    friendshipWith: (player: Player) => friendships.value.find((friendship) => friendship.otherPlayer.id === player.id),
    reload: load,
    searchPlayers,
    sendRequest,
    accept,
    remove,
  }
}
