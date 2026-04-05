'use strict';

/**
 * Health Index calculation (0–100, grade A–E)
 *
 * Formula:
 *   score = Σ(weight_i * statusScore_i) / Σ(weight_i) * 100
 *
 * Status scores:
 *   normal   → 1.0
 *   warning  → 0.5
 *   critical → 0.0
 *
 * Additional penalty: -3 points per unique alert (capped at -15)
 */

const STATUS_SCORE = { normal: 1.0, warning: 0.5, critical: 0.0 };

function gradeFromScore(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'E';
}

function statusFromScore(score) {
  if (score >= 75) return 'normal';
  if (score >= 45) return 'warning';
  return 'critical';
}

function calculateHealthIndex(factors, alerts) {
  if (!factors || factors.length === 0) {
    return { score: 100, grade: 'A', status: 'normal', factors: [] };
  }

  let weightedSum = 0;
  let totalWeight = 0;
  const enrichedFactors = [];

  for (const factor of factors) {
    const ss = STATUS_SCORE[factor.status] ?? 1.0;
    const contribution = +(factor.weight * ss * 100).toFixed(1);
    const maxContribution = +(factor.weight * 100).toFixed(1);
    weightedSum += factor.weight * ss;
    totalWeight += factor.weight;
    enrichedFactors.push({
      ...factor,
      contribution,
      maxContribution,
      loss: +(maxContribution - contribution).toFixed(1)
    });
  }

  let rawScore = totalWeight > 0 ? (weightedSum / totalWeight) * 100 : 100;

  // Alert penalty: -3 per alert, max -15
  const alertPenalty = Math.min(alerts.length * 3, 15);
  let score = Math.max(0, Math.round(rawScore - alertPenalty));

  // Sort factors by loss descending (worst contributors first)
  enrichedFactors.sort((a, b) => b.loss - a.loss);

  return {
    score,
    grade: gradeFromScore(score),
    status: statusFromScore(score),
    factors: enrichedFactors
  };
}

module.exports = { calculateHealthIndex };
