export interface ParsedInviteTokenIdentifier {
  brokerageId: string | null;
  teamId: string | null;
  email: string;
}

/**
 * Encode brokerage + optional team scope into VerificationToken.identifier
 * so invited users join the inviting brokerage without a schema migration.
 */
export function formatInviteIdentifier(
  brokerageId: string,
  teamId: string | null,
  email: string
): string {
  const teamSegment = teamId && teamId.trim() ? teamId.trim() : '-';
  return `invite:${brokerageId.trim()}:${teamSegment}:${email.trim().toLowerCase()}`;
}

/**
 * Parse either the scoped `invite:<brokerageId>:<teamId|->:<email>` format
 * or legacy `invite:<email>` format.
 */
export function parseInviteIdentifier(identifier: unknown): ParsedInviteTokenIdentifier | null {
  if (typeof identifier !== 'string' || !identifier.startsWith('invite:')) {
    return null;
  }
  const rest = identifier.slice('invite:'.length);
  if (!rest) return null;

  // New scoped format has 3 colon-separated parts (ids are UUIDs, emails have no colons).
  const parts = rest.split(':');
  if (parts.length === 3) {
    const [brokerageId, rawTeamId, rawEmail] = parts;
    const email = rawEmail.trim().toLowerCase();
    if (!brokerageId.trim() || !email) return null;
    const teamId = rawTeamId && rawTeamId !== '-' ? rawTeamId.trim() : null;
    return {
      brokerageId: brokerageId.trim(),
      teamId,
      email,
    };
  }

  // Legacy format: `invite:<email>`
  if (parts.length === 1 && rest.includes('@')) {
    return {
      brokerageId: null,
      teamId: null,
      email: rest.trim().toLowerCase(),
    };
  }

  return null;
}
