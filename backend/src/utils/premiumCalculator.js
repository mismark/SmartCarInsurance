/**
 * Premium calculator based on configurable product rules.
 */
const calculatePremium = (product, vehicle, customer) => {
  const { baseRate, vehicleTypeRates, minPremium, deductibleRate, minDeductible } = product;
  const vehicleValue = vehicle.estimatedValue;
  const vehicleAge = new Date().getFullYear() - vehicle.year;

  // Base premium
  let premium = vehicleValue * (baseRate / 100);

  // Vehicle type multiplier
  const typeMultiplier = vehicleTypeRates[vehicle.vehicleType] || 1.0;
  premium *= typeMultiplier;

  // Age multiplier: older vehicles carry slightly higher risk
  let ageMultiplier = 1.0;
  if (vehicleAge > 10) ageMultiplier = 1.3;
  else if (vehicleAge > 7) ageMultiplier = 1.2;
  else if (vehicleAge > 5) ageMultiplier = 1.1;
  else if (vehicleAge > 3) ageMultiplier = 1.05;
  premium *= ageMultiplier;

  // Enforce minimum premium
  premium = Math.max(premium, minPremium);

  // Deductible
  const deductibleAmount = Math.max(vehicleValue * (deductibleRate / 100), minDeductible);

  const breakdown = {
    vehicleValue,
    baseRate: `${baseRate}%`,
    baseAmount: vehicleValue * (baseRate / 100),
    vehicleTypeMultiplier: typeMultiplier,
    ageMultiplier,
    calculatedPremium: premium,
    deductibleAmount,
  };

  return {
    calculatedPremium: Math.round(premium * 100) / 100,
    deductibleAmount: Math.round(deductibleAmount * 100) / 100,
    vehicleTypeMultiplier: typeMultiplier,
    ageMultiplier,
    breakdown,
  };
};

module.exports = { calculatePremium };
