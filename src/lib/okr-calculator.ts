export type CalculationMethod = 
  | 'HIGHER_IS_BETTER'
  | 'LOWER_IS_BETTER'
  | 'ZERO_IS_BEST'
  | 'EXACT_TARGET'
  | 'MAXIMUM_LIMIT'
  | 'MINIMUM_LIMIT';

interface CalculateScoreArgs {
  method: CalculationMethod;
  actual: number | null | undefined;
  baseline: number | null | undefined;
  target: number | null | undefined;
}

interface CalculationResult {
  rawScore: number | null;
  finalScore: number; // Clamped between 0 and potentially > 100
  status: 'FAIL' | 'PASS' | 'IN_PROGRESS';
}

/**
 * Calculates the score for a Key Result based on the specified method.
 * @param {CalculateScoreArgs} args - The arguments for the calculation.
 * @returns {CalculationResult} The result of the calculation.
 */
export function calculateKRScore({
  method,
  actual,
  baseline,
  target,
}: CalculateScoreArgs): CalculationResult {
  const safeActual = actual ?? 0;
  // For limit-based methods, baseline might be null, which is fine.
  const safeBaseline = baseline ?? 0;
  const safeTarget = target ?? 0;
  
  let rawScore: number | null = 0;

  switch (method) {
    case 'HIGHER_IS_BETTER': {
      if (safeTarget <= safeBaseline) {
        rawScore = safeActual >= safeTarget ? 100 : 0;
      } else {
        rawScore = ((safeActual - safeBaseline) / (safeTarget - safeBaseline)) * 100;
      }
      break;
    }
    case 'LOWER_IS_BETTER': {
      if (safeTarget >= safeBaseline) {
        rawScore = safeActual <= safeTarget ? 100 : 0;
      } else {
        rawScore = ((safeBaseline - safeActual) / (safeBaseline - safeTarget)) * 100;
      }
      break;
    }
    case 'ZERO_IS_BEST': {
       const newTarget = 0;
       if (safeBaseline <= newTarget) {
           rawScore = safeActual <= newTarget ? 100 : 0;
       } else {
           // Progress is measured by how much the value has dropped in relation to the baseline.
           rawScore = ((safeBaseline - safeActual) / safeBaseline) * 100;
       }
       break;
    }
    case 'EXACT_TARGET': {
      if (safeBaseline === safeTarget) {
        rawScore = safeActual === safeTarget ? 100 : 0;
      } else {
        const deviation = Math.abs(safeActual - safeTarget);
        const maxDeviation = Math.abs(safeBaseline - safeTarget);
        rawScore = (1 - (deviation / maxDeviation)) * 100;
      }
      break;
    }
    case 'MAXIMUM_LIMIT': {
      rawScore = safeActual <= safeTarget ? 100 : 0;
      break;
    }
    case 'MINIMUM_LIMIT': {
      rawScore = safeActual >= safeTarget ? 100 : 0;
      break;
    }
    default:
      rawScore = 0;
  }
  
  const finalScore = Math.max(0, rawScore ?? 0);
  const status = finalScore >= 100 ? 'PASS' : finalScore > 0 ? 'IN_PROGRESS' : 'FAIL';

  return { rawScore, finalScore, status };
}
