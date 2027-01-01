import { describe, expect, it } from 'vitest';
import { formatInviteIdentifier, parseInviteIdentifier } from './invite-token';

describe('invite token identifier helpers', () => {
  it('round-trips scoped brokerage and team invite identifiers', () => {
    const id = formatInviteIdentifier('brk_123', 'team_456', 'Agent@Realty.com');
    expect(id).toBe('invite:brk_123:team_456:agent@realty.com');
    expect(parseInviteIdentifier(id)).toEqual({
      brokerageId: 'brk_123',
      teamId: 'team_456',
      email: 'agent@realty.com',
    });
  });

  it('uses "-" sentinel when teamId is null or blank', () => {
    expect(formatInviteIdentifier('brk_123', null, 'agent@realty.com')).toBe(
      'invite:brk_123:-:agent@realty.com'
    );
    expect(formatInviteIdentifier('brk_123', '   ', 'agent@realty.com')).toBe(
      'invite:brk_123:-:agent@realty.com'
    );
    expect(parseInviteIdentifier('invite:brk_123:-:agent@realty.com')).toEqual({
      brokerageId: 'brk_123',
      teamId: null,
      email: 'agent@realty.com',
    });
  });

  it('parses legacy invite:<email> identifiers', () => {
    expect(parseInviteIdentifier('invite:Legacy@Realty.com')).toEqual({
      brokerageId: null,
      teamId: null,
      email: 'legacy@realty.com',
    });
  });

  it('rejects malformed or non-invite identifiers', () => {
    expect(parseInviteIdentifier(null)).toBeNull();
    expect(parseInviteIdentifier('')).toBeNull();
    expect(parseInviteIdentifier('verify:a@b.com')).toBeNull();
    expect(parseInviteIdentifier('invite:')).toBeNull();
    expect(parseInviteIdentifier('invite:brk_1:-:')).toBeNull();
    expect(parseInviteIdentifier('invite:brk_1:missingcolons')).toBeNull();
  });
});
