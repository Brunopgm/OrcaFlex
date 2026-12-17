import { parseMember, parseMembers } from '#shared/access/parse'
import type { AccessResult } from '#shared/access/results'
import type { Member } from '#shared/access/types'
import { accessFailureFrom, accessLoadFailure, idSegment, type ApiClient, type ApiReply } from './api-client'
import type { TeamRepository } from './team-repository'

/** `TeamRepository` over `/api/team` (docs/features/07-stores-and-roles.md). */
export function createApiTeamRepository(client: ApiClient): TeamRepository {
  function member<E>(reply: ApiReply | null, status: number): AccessResult<Member, E> {
    const value = reply?.status === status ? parseMember(reply.body) : null
    if (value) return { ok: true, value }
    return accessFailureFrom<E>(reply && reply.status < 300 ? null : reply)
  }

  return {
    async load() {
      const reply = await client.request('GET', '/api/team')
      const members = reply?.status === 200 ? parseMembers(reply.body) : null
      return members ? { status: 'ok', members } : { status: accessLoadFailure(reply), members: [] }
    },
    addMember: async input => member(await client.request('POST', '/api/team', input), 201),
    changeRole: async (email, role, revision) => member(await client.request('PUT', `/api/team/${idSegment(email)}`, { role, revision }), 200),
    async removeMember(email, revision) {
      const reply = await client.request('DELETE', `/api/team/${idSegment(email)}?revision=${revision}`)
      if (reply?.status === 204) return { ok: true, value: undefined }
      return accessFailureFrom(reply && reply.status < 300 ? null : reply)
    }
  }
}
