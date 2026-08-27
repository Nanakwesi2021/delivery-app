import { describe, it, expect } from 'vitest';

const VALID_TRANSITIONS: Record<string, string[]> = {
  pending: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['picked_up'],
  picked_up: ['delivered'],
  delivered: [],
  cancelled: []
};

function canTransition(from: string, to: string): boolean {
  const allowed = VALID_TRANSITIONS[from];
  return allowed ? allowed.includes(to) : false;
}

describe('Order State Machine', () => {
  describe('valid transitions', () => {
    const validPaths = [
      ['pending', 'accepted'],
      ['accepted', 'preparing'],
      ['preparing', 'ready'],
      ['ready', 'picked_up'],
      ['picked_up', 'delivered'],
      ['pending', 'cancelled'],
      ['accepted', 'cancelled'],
      ['preparing', 'cancelled']
    ];

    it.each(validPaths)('should allow %s -> %s', (from, to) => {
      expect(canTransition(from, to)).toBe(true);
    });
  });

  describe('invalid transitions', () => {
    const invalidPaths = [
      ['pending', 'preparing'],
      ['pending', 'delivered'],
      ['pending', 'picked_up'],
      ['accepted', 'delivered'],
      ['accepted', 'picked_up'],
      ['preparing', 'delivered'],
      ['preparing', 'picked_up'],
      ['ready', 'cancelled'],
      ['ready', 'preparing'],
      ['picked_up', 'cancelled'],
      ['picked_up', 'ready'],
      ['delivered', 'cancelled'],
      ['delivered', 'pending'],
      ['cancelled', 'pending'],
      ['cancelled', 'accepted']
    ];

    it.each(invalidPaths)('should reject %s -> %s', (from, to) => {
      expect(canTransition(from, to)).toBe(false);
    });
  });

  describe('happy path', () => {
    it('should complete the full order lifecycle', () => {
      const path = ['pending', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered'];
      for (let i = 0; i < path.length - 1; i++) {
        expect(canTransition(path[i], path[i + 1])).toBe(true);
      }
    });
  });

  describe('terminal states', () => {
    it('delivered should have no valid transitions', () => {
      expect(VALID_TRANSITIONS['delivered']).toEqual([]);
    });

    it('cancelled should have no valid transitions', () => {
      expect(VALID_TRANSITIONS['cancelled']).toEqual([]);
    });
  });
});
