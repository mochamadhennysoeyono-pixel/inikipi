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
  finalScore: number; // Clamped between 0 and 100 for KPI
  status: 'FAIL' | 'PASS' | 'IN_PROGRESS';
}

/**
 * Calculates the score for a KPI Indicator based on the specified method.
 * As per business rules for KPI, the final score is capped at 100.
 * @param {CalculateScoreArgs} args - The arguments for the calculation.
 * @returns {CalculationResult} The result of the calculation.
 */
export function calculateKpiScore({
  method,
  actual,
  baseline,
  target,
}: CalculateScoreArgs): CalculationResult {
  const safeActual = actual ?? 0;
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
      // Per user spec for "Target Minimal": Score is 100 if actual is 0, and 0 if actual reaches target.
      // Formula: (1 - (actual / target)) * 100
      if (safeTarget <= 0) {
        // This case should be handled by ZERO_IS_BEST, but as a fallback:
        // If target is 0 or less, you only pass if actual is also 0 or less.
        rawScore = safeActual <= safeTarget ? 100 : 0;
      } else {
        rawScore = (1 - (safeActual / safeTarget)) * 100;
      }
      break;
    }
    case 'ZERO_IS_BEST': {
      // As per docs: If actual is 0, score is 100. If there's any error (actual > 0), score is 0.
      rawScore = safeActual === 0 ? 100 : 0;
      break;
    }
    case 'EXACT_TARGET': {
      if (safeBaseline === safeTarget) {
        rawScore = safeActual === safeTarget ? 100 : 0;
      } else {
        const deviation = Math.abs(safeActual - safeTarget);
        const maxDeviation = Math.abs(safeBaseline - safeTarget);
        if (maxDeviation === 0) {
          rawScore = deviation === 0 ? 100 : 0;
        } else {
          rawScore = (1 - (deviation / maxDeviation)) * 100;
        }
      }
      break;
    }
    case 'MAXIMUM_LIMIT': {
      // Score is 100 if the actual value does not exceed the target (ceiling). Also called "Target Limit".
      rawScore = safeActual <= safeTarget ? 100 : 0;
      break;
    }
    case 'MINIMUM_LIMIT': {
      // This method is for when a minimum value must be achieved. E.g., "Sales must be at least 500".
      // If actual is 500 or more, score is 100. This is DIFFERENT from "Target Minimal (LOWER_IS_BETTER)".
      rawScore = safeActual >= safeTarget ? 100 : 0;
      break;
    }
    default:
      rawScore = 0;
  }
  
  // For KPI calculations, the final score is capped at 100.
  // Unlike OKRs where >100% is possible (stretch goals), for KPIs, 100 is the max.
  const finalScore = Math.max(0, Math.min(rawScore ?? 0, 100));

  const status = finalScore >= 100 ? 'PASS' : finalScore > 0 ? 'IN_PROGRESS' : 'FAIL';

  return { rawScore, finalScore, status };
}
