/**
 * level-config.js
 * ---------------
 * Centralized configuration for all 10 Rhythm workshop levels.
 * Every level shares the same reusable game engine while tuning bobbins,
 * timer, spool supply, pattern complexity, winding speed, tension, and scoring.
 */

const LevelConfig = (() => {
  const LEVELS = Object.freeze([
    {
      level: 1,
      name: "Beginner Workshop",
      difficulty: "Tutorial",
      description: "One bobbin, slow simple patterns, and a generous timer to learn the controls.",
      bobbins: 1,
      startingTimer: 90,
      spoolQuantity: 36,
      patternLength: { min: 3, max: 4 },
      patternComplexity: { minDirectionChanges: 1, minBobbinSwitches: 0 },
      windingSpeed: 1.0,
      autoNextDelay: 1.0,
      tensionLimit: 100,
      mistakeIncrease: 26,
      correctStepRelief: 8,
      patternCompleteRelief: 16,
      recoverAmount: 35,
      patternsToComplete: 4,
      scoreMultiplier: 1.0,
      accuracyBonus: 30
    },
    {
      level: 2,
      name: "Dual Bobbin Introduction",
      difficulty: "Easy",
      description: "Two bobbins with simple left/right patterns. Switch lanes using 1 and 2.",
      bobbins: 2,
      startingTimer: 75,
      spoolQuantity: 28,
      patternLength: { min: 4, max: 5 },
      patternComplexity: { minDirectionChanges: 1, minBobbinSwitches: 1 },
      windingSpeed: 1.08,
      autoNextDelay: 0.9,
      tensionLimit: 100,
      mistakeIncrease: 30,
      correctStepRelief: 7,
      patternCompleteRelief: 15,
      recoverAmount: 34,
      patternsToComplete: 5,
      scoreMultiplier: 1.25,
      accuracyBonus: 40
    },
    {
      level: 3,
      name: "Thread Master",
      difficulty: "Medium",
      description: "Medium-length dual-bobbin patterns with more frequent direction changes.",
      bobbins: 2,
      startingTimer: 72,
      spoolQuantity: 28,
      patternLength: { min: 4, max: 6 },
      patternComplexity: { minDirectionChanges: 2, minBobbinSwitches: 1 },
      windingSpeed: 1.16,
      autoNextDelay: 0.85,
      tensionLimit: 100,
      mistakeIncrease: 32,
      correctStepRelief: 7,
      patternCompleteRelief: 14,
      recoverAmount: 32,
      patternsToComplete: 5,
      scoreMultiplier: 1.4,
      accuracyBonus: 50
    },
    {
      level: 4,
      name: "Speed Challenge",
      difficulty: "Medium-Hard",
      description: "Faster winding pace, shorter response window, and reduced spool supply.",
      bobbins: 2,
      startingTimer: 65,
      spoolQuantity: 27,
      patternLength: { min: 5, max: 6 },
      patternComplexity: { minDirectionChanges: 2, minBobbinSwitches: 2 },
      windingSpeed: 1.25,
      autoNextDelay: 0.78,
      tensionLimit: 100,
      mistakeIncrease: 34,
      correctStepRelief: 6,
      patternCompleteRelief: 13,
      recoverAmount: 31,
      patternsToComplete: 6,
      scoreMultiplier: 1.6,
      accuracyBonus: 60
    },
    {
      level: 5,
      name: "Pattern Expert",
      difficulty: "Hard",
      description: "Longer seam sequences with frequent bobbin switching and higher tension.",
      bobbins: 2,
      startingTimer: 65,
      spoolQuantity: 29,
      patternLength: { min: 5, max: 7 },
      patternComplexity: { minDirectionChanges: 3, minBobbinSwitches: 2 },
      windingSpeed: 1.32,
      autoNextDelay: 0.74,
      tensionLimit: 100,
      mistakeIncrease: 36,
      correctStepRelief: 6,
      patternCompleteRelief: 12,
      recoverAmount: 30,
      patternsToComplete: 6,
      scoreMultiplier: 1.8,
      accuracyBonus: 70
    },
    {
      level: 6,
      name: "Tension Control",
      difficulty: "Hard+",
      description: "Mistakes spike tension sharply; steady accurate winds are needed to recover.",
      bobbins: 2,
      startingTimer: 62,
      spoolQuantity: 28,
      patternLength: { min: 5, max: 7 },
      patternComplexity: { minDirectionChanges: 3, minBobbinSwitches: 2 },
      windingSpeed: 1.4,
      autoNextDelay: 0.7,
      tensionLimit: 100,
      mistakeIncrease: 40,
      correctStepRelief: 5,
      patternCompleteRelief: 11,
      recoverAmount: 28,
      patternsToComplete: 6,
      scoreMultiplier: 2.0,
      accuracyBonus: 80
    },
    {
      level: 7,
      name: "Rapid Winding",
      difficulty: "Very Hard",
      description: "Fast-paced 7-pattern run with a tight timer and high score multipliers.",
      bobbins: 2,
      startingTimer: 58,
      spoolQuantity: 32,
      patternLength: { min: 6, max: 7 },
      patternComplexity: { minDirectionChanges: 3, minBobbinSwitches: 3 },
      windingSpeed: 1.48,
      autoNextDelay: 0.66,
      tensionLimit: 100,
      mistakeIncrease: 40,
      correctStepRelief: 5,
      patternCompleteRelief: 10,
      recoverAmount: 28,
      patternsToComplete: 7,
      scoreMultiplier: 2.25,
      accuracyBonus: 95
    },
    {
      level: 8,
      name: "Precision Workshop",
      difficulty: "Expert",
      description: "Complex 8-step seams where accuracy and combo streaks are essential.",
      bobbins: 2,
      startingTimer: 56,
      spoolQuantity: 34,
      patternLength: { min: 6, max: 8 },
      patternComplexity: { minDirectionChanges: 4, minBobbinSwitches: 3 },
      windingSpeed: 1.56,
      autoNextDelay: 0.62,
      tensionLimit: 100,
      mistakeIncrease: 42,
      correctStepRelief: 5,
      patternCompleteRelief: 10,
      recoverAmount: 26,
      patternsToComplete: 7,
      scoreMultiplier: 2.5,
      accuracyBonus: 110
    },
    {
      level: 9,
      name: "Master Artisan",
      difficulty: "Master",
      description: "Advanced alternating sequences, tight timer, and strict spool discipline.",
      bobbins: 2,
      startingTimer: 54,
      spoolQuantity: 38,
      patternLength: { min: 6, max: 8 },
      patternComplexity: { minDirectionChanges: 4, minBobbinSwitches: 4 },
      windingSpeed: 1.65,
      autoNextDelay: 0.58,
      tensionLimit: 100,
      mistakeIncrease: 44,
      correctStepRelief: 4,
      patternCompleteRelief: 9,
      recoverAmount: 25,
      patternsToComplete: 8,
      scoreMultiplier: 2.75,
      accuracyBonus: 130
    },
    {
      level: 10,
      name: "Ultimate Rhythm Challenge",
      difficulty: "Ultimate",
      description: "The final luthier trial: long complex seams, rapid pace, and strict tension.",
      bobbins: 2,
      startingTimer: 52,
      spoolQuantity: 36,
      patternLength: { min: 7, max: 8 },
      patternComplexity: { minDirectionChanges: 5, minBobbinSwitches: 4 },
      windingSpeed: 1.75,
      autoNextDelay: 0.55,
      tensionLimit: 100,
      mistakeIncrease: 46,
      correctStepRelief: 4,
      patternCompleteRelief: 8,
      recoverAmount: 24,
      patternsToComplete: 8,
      scoreMultiplier: 3.0,
      accuracyBonus: 160
    }
  ]);

  const TOTAL_LEVELS = LEVELS.length;

  function clampLevelNumber(levelNumber) {
    const n = Math.floor(Number(levelNumber) || 1);
    return Math.max(1, Math.min(TOTAL_LEVELS, n));
  }

  function getLevel(levelNumber = 1) {
    return LEVELS[clampLevelNumber(levelNumber) - 1];
  }

  function getAllLevels() {
    return LEVELS.slice();
  }

  function isDualBobbin(levelNumber = 1) {
    return getLevel(levelNumber).bobbins === 2;
  }

  return {
    TOTAL_LEVELS,
    LEVELS,
    clampLevelNumber,
    getLevel,
    getAllLevels,
    isDualBobbin
  };
})();

if (typeof window !== "undefined") {
  window.LevelConfig = LevelConfig;
}
