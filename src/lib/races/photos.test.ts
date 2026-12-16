import { describe, expect, it } from 'vitest';
import { fitWithin, photosLeft, MAX_PHOTOS_PER_MEMBER } from './photos';

describe('fitWithin', () => {
	it('shrinks the long side to the limit and keeps the shape', () => {
		expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
		expect(fitWithin(3000, 4000, 400)).toEqual({ width: 300, height: 400 });
	});
	it('never enlarges', () => {
		expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
	});
	it('never returns zero', () => {
		expect(fitWithin(10000, 1, 400)).toEqual({ width: 400, height: 1 });
		expect(fitWithin(0, 0, 400)).toEqual({ width: 1, height: 1 });
	});
});

describe('photosLeft', () => {
	it('counts down from the limit and stops at zero', () => {
		expect(photosLeft(0)).toBe(MAX_PHOTOS_PER_MEMBER);
		expect(photosLeft(7)).toBe(3);
		expect(photosLeft(10)).toBe(0);
		expect(photosLeft(12)).toBe(0);
	});
});
