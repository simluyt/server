import {
    advanceCourseProgress,
    AGILITY_OBSTACLES,
    canUseCourseObstacle,
    DEBUG_ROOFTOP_COURSE_KEY,
    findAgilityObstacle,
    getAgilityCourse,
    readAgilityCourseProgress,
} from './agility-course-data';

describe('agility course data helpers', () => {
    const rooftopObstacles = AGILITY_OBSTACLES.filter(obstacle => obstacle.course?.key === DEBUG_ROOFTOP_COURSE_KEY);

    it('finds obstacles by object id and normalized option', () => {
        expect(findAgilityObstacle(1947, 'climb-over')?.key).toBe('debug-rooftop-wall');
        expect(findAgilityObstacle(2312, 'walk-on')?.key).toBe('debug-rooftop-rope');
        expect(findAgilityObstacle(2312, 'mine')).toBeNull();
    });

    it('allows the first course obstacle without existing progress', () => {
        expect(canUseCourseObstacle(rooftopObstacles[0], null)).toBe(true);
        expect(canUseCourseObstacle(rooftopObstacles[1], null)).toBe(false);
    });

    it('advances ordered course progress', () => {
        const firstStep = advanceCourseProgress(rooftopObstacles[0], null);

        expect(firstStep).toEqual({
            progress: { courseKey: DEBUG_ROOFTOP_COURSE_KEY, nextStep: 1, laps: 0 },
            completedLap: false,
            lapBonusExperience: 0,
            message: null,
        });
        expect(canUseCourseObstacle(rooftopObstacles[1], firstStep!.progress)).toBe(true);
        expect(canUseCourseObstacle(rooftopObstacles[2], firstStep!.progress)).toBe(false);
    });

    it('resets to the first step when the final obstacle completes a lap', () => {
        const finalStep = rooftopObstacles[rooftopObstacles.length - 1];
        const result = advanceCourseProgress(finalStep, {
            courseKey: DEBUG_ROOFTOP_COURSE_KEY,
            nextStep: rooftopObstacles.length - 1,
            laps: 2,
        });

        expect(result).toEqual({
            progress: { courseKey: DEBUG_ROOFTOP_COURSE_KEY, nextStep: 0, laps: 3 },
            completedLap: true,
            lapBonusExperience: getAgilityCourse(DEBUG_ROOFTOP_COURSE_KEY)!.lapBonusExperience,
            message: getAgilityCourse(DEBUG_ROOFTOP_COURSE_KEY)!.completionMessage,
        });
    });

    it('reads course progress defensively', () => {
        expect(readAgilityCourseProgress({ courseKey: DEBUG_ROOFTOP_COURSE_KEY, nextStep: 1.9, laps: 2.1 })).toEqual({
            courseKey: DEBUG_ROOFTOP_COURSE_KEY,
            nextStep: 1,
            laps: 2,
        });
        expect(readAgilityCourseProgress({ courseKey: DEBUG_ROOFTOP_COURSE_KEY, nextStep: '1', laps: 2 })).toBeNull();
        expect(readAgilityCourseProgress(null)).toBeNull();
    });
});
