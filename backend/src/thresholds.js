'use strict';

/**
 * Threshold definitions based on locomotive_sensors_thresholds.docx
 * Each entry defines normal/warning/critical ranges, weight in health index,
 * and alert messages.
 */

const ALERT_MESSAGES = {
  speed_critical: {
    message: 'Скорость превышает лимит участка более чем на 10% при отсутствии команды торможения',
    recommendation: 'Применить торможение немедленно. Возможен отказ тормозной системы или несанкционированное движение.'
  },
  speed_warning: {
    message: 'Скорость приближается к лимиту участка (>90%)',
    recommendation: 'Снизить позицию контроллера, подготовиться к торможению.'
  },
  brakePipePressureAtm_critical: {
    message: 'Давление в тормозной магистрали <3.5 атм при движении — угроза неуправляемого движения',
    recommendation: 'АВТОСТОП активирован. Немедленно уведомить диспетчера.'
  },
  brakePipePressureAtm_warning: {
    message: 'Давление в тормозной магистрали снижается — возможна скрытая утечка',
    recommendation: 'Проверить целостность тормозной магистрали. Снизить скорость до 40 км/ч.'
  },
  oilPressureKgfCm2_critical: {
    message: 'Давление масла <2.5 кгс/см² — реле РД-2 заглушит дизель',
    recommendation: 'Автостоп двигателя неизбежен. Риск задира вкладышей через 30–60 сек.'
  },
  oilPressureKgfCm2_warning: {
    message: 'Давление масла ниже нормы',
    recommendation: 'Снизить нагрузку. Проверить масляную систему и уровень масла.'
  },
  oilTempC_critical: {
    message: 'Температура масла критическая (>105°C)',
    recommendation: 'Автостоп двигателя. Дать остыть перед повторным запуском.'
  },
  oilTempC_warning: {
    message: 'Температура масла повышена (90–105°C)',
    recommendation: 'Снизить нагрузку. Включить принудительное охлаждение.'
  },
  coolantTempInC_critical: {
    message: 'Температура охлаждающей жидкости на входе критическая',
    recommendation: 'Заглушить двигатель. Угроза перегрева.'
  },
  coolantTempInC_warning: {
    message: 'Температура охлаждающей жидкости на входе повышена',
    recommendation: 'Снизить нагрузку. Проверить систему охлаждения.'
  },
  coolantTempOutC_critical: {
    message: 'Температура охлаждающей жидкости на выходе критическая',
    recommendation: 'Заглушить двигатель. Угроза перегрева.'
  },
  coolantTempOutC_warning: {
    message: 'Температура охлаждающей жидкости на выходе повышена',
    recommendation: 'Снизить нагрузку. Проверить радиатор.'
  },
  fuelLevelPercent_critical: {
    message: 'Уровень топлива критический (<10%) — угроза остановки двигателя',
    recommendation: 'Следовать в ближайшее депо немедленно.'
  },
  fuelLevelPercent_warning: {
    message: 'Уровень топлива низкий (10–15%)',
    recommendation: 'Пересчитать запас хода. Запланировать дозаправку.'
  },
  fuelConsumptionLph_critical: {
    message: 'Расход топлива в 2 раза выше нормы — ПОЖАРНАЯ ОПАСНОСТЬ: возможна утечка или разрушение форсунки',
    recommendation: 'Заглушить двигатель. Осмотреть топливную систему. При наличии дыма — вызвать пожарных.'
  },
  fuelConsumptionLph_warning: {
    message: 'Расход топлива на 30% выше нормы',
    recommendation: 'Проверить форсунки и топливные магистрали. Пересчитать запас хода до депо.'
  },
  cylinderExhaustTempsC_critical: {
    message: 'Разброс температур выхлопа цилиндров >60°C — вероятен отказ форсунки',
    recommendation: 'Заглушить двигатель. Осмотреть форсунки и цилиндры.'
  },
  cylinderExhaustTempsC_warning: {
    message: 'Разброс температур выхлопа цилиндров повышен (40–60°C)',
    recommendation: 'Вести наблюдение. Снизить нагрузку.'
  },
  turbochargerTempC_critical: {
    message: 'Температура турбокомпрессора критическая',
    recommendation: 'Снизить нагрузку. Угроза повреждения турбокомпрессора.'
  },
  turbochargerTempC_warning: {
    message: 'Температура турбокомпрессора повышена',
    recommendation: 'Вести наблюдение. Снизить нагрузку.'
  },
  boostPressureAtm_warning: {
    message: 'Давление наддува ниже нормы — возможна неисправность турбокомпрессора',
    recommendation: 'Ожидается потеря мощности и повышенная дымность выхлопа.'
  },
  boostPressureAtm_critical: {
    message: 'Давление наддува критически низкое',
    recommendation: 'Снизить нагрузку. Турбокомпрессор вероятно повреждён.'
  },
  mainReservoirPressureAtm_warning: {
    message: 'Давление в главном резервуаре ниже нормы',
    recommendation: 'Проверить компрессор и пневматическую систему.'
  },
  catenaryVoltageKv_critical: {
    message: 'Напряжение контактной сети выходит за допустимые пределы — угроза повреждения оборудования',
    recommendation: 'Ограничить тягу. Уведомить диспетчера и службу электроснабжения.'
  },
  catenaryVoltageKv_warning: {
    message: 'Напряжение контактной сети вне нормального диапазона (19–22 кВ или >27.5 кВ)',
    recommendation: 'Снизить тяговый ток. Вести наблюдение.'
  },
  insulationResistanceMohm_critical: {
    message: 'Сопротивление изоляции <0.3 МОм — угроза пробоя и поражения персонала',
    recommendation: 'ЗАПРЕТ ВЫЕЗДА. Осмотреть высоковольтную изоляцию.'
  },
  insulationResistanceMohm_warning: {
    message: 'Сопротивление изоляции низкое (<1 МОм)',
    recommendation: 'Осмотреть изоляцию перед следующим выездом.'
  },
  igbtTempsC_critical: {
    message: 'Температура IGBT-модуля >125°C — секция будет отключена',
    recommendation: 'Автоснижение тяги активировано. Проверить охлаждение инвертора.'
  },
  igbtTempsC_warning: {
    message: 'Температура IGBT повышена (>120°C)',
    recommendation: 'Снизить тягу. Проверить охлаждение инвертора.'
  },
  tractionMotorWindingTempsC_critical: {
    message: 'Температура обмоток тягового двигателя критическая',
    recommendation: 'Немедленно снизить тягу. Угроза выхода двигателя из строя.'
  },
  tractionMotorWindingTempsC_warning: {
    message: 'Температура обмоток тягового двигателя повышена',
    recommendation: 'Снизить нагрузку. Вести наблюдение.'
  },
  axleBoxTempsC_critical: {
    message: 'Температура буксы критическая — разрушение подшипника неизбежно',
    recommendation: 'СТОП. Угроза разрушения подшипника. Движение запрещено.'
  },
  axleBoxTempsC_warning: {
    message: 'Температура буксы на 15°C выше соседних — деградация подшипника через 2–4 часа',
    recommendation: 'Ограничить скорость до 40 км/ч. Запланировать осмотр в ближайшем депо.'
  },
  pantographHydraulicPressureAtm_warning: {
    message: 'Давление гидросистемы токоприёмника ниже нормы',
    recommendation: 'Проверить гидравлическую систему токоприёмника.'
  },
  pantographHydraulicPressureAtm_critical: {
    message: 'Давление гидросистемы токоприёмника критическое',
    recommendation: 'Токоприёмник может потерять контакт с сетью. Снизить скорость.'
  },
  dcLinkVoltageV_warning: {
    message: 'Напряжение звена постоянного тока ниже нормы',
    recommendation: 'Проверить инверторную систему.'
  },
  dcLinkVoltageV_critical: {
    message: 'Напряжение звена постоянного тока критически низкое',
    recommendation: 'Тяга недоступна. Безопасно остановить поезд.'
  }
};

// TE33A threshold definitions
const TE33A_THRESHOLDS = {
  speed: { label: 'Скорость', unit: 'км/ч', weight: 0.08, dynamic: true },
  brakePipePressureAtm: {
    label: 'Давление тормозной магистрали', unit: 'атм', weight: 0.18,
    normal: [4.8, 5.2], warning: [4.5, 4.8], criticalMax: 3.5
  },
  oilPressureKgfCm2: {
    label: 'Давление масла', unit: 'кгс/см²', weight: 0.18,
    normal: [4.5, 6.5], warning: [3.5, 4.5], criticalMax: 2.5
  },
  oilTempC: {
    label: 'Температура масла', unit: '°C', weight: 0.10,
    normal: [70, 90], warning: [90, 105], criticalMin: 105
  },
  coolantTempInC: {
    label: 'Температура охладителя (вход)', unit: '°C', weight: 0.06,
    normal: [75, 85], warning: [85, 95], criticalMin: 95
  },
  coolantTempOutC: {
    label: 'Температура охладителя (выход)', unit: '°C', weight: 0.04,
    normal: [75, 90], warning: [90, 100], criticalMin: 100
  },
  fuelLevelPercent: {
    label: 'Уровень топлива', unit: '%', weight: 0.10,
    normalMin: 15, warningMin: 10, criticalMax: 10
  },
  fuelConsumptionLph: {
    label: 'Расход топлива', unit: 'л/ч', weight: 0.06,
    normalMax: 806, warningMax: 992, criticalMin: 992
  },
  cylinderExhaustTempsC: {
    label: 'Разброс темп. цилиндров', unit: '°C', weight: 0.10,
    arraySpread: true, warningSpread: 40, criticalSpread: 60
  },
  turbochargerTempC: {
    label: 'Температура турбокомпрессора', unit: '°C', weight: 0.05,
    normal: [60, 110], warning: [110, 125], criticalMin: 125
  },
  boostPressureAtm: {
    label: 'Давление наддува', unit: 'атм', weight: 0.05,
    normal: [1.5, 2.2], warningMin: 1.2, criticalMax: 1.2
  }
};

// KZ8A threshold definitions
const KZ8A_THRESHOLDS = {
  speed: { label: 'Скорость', unit: 'км/ч', weight: 0.08, dynamic: true },
  brakePipePressureAtm: {
    label: 'Давление тормозной магистрали', unit: 'атм', weight: 0.18,
    normal: [4.8, 5.2], warning: [4.5, 4.8], criticalMax: 3.5
  },
  catenaryVoltageKv: {
    label: 'Напряжение контактной сети', unit: 'кВ', weight: 0.18,
    normal: [22.0, 27.5], warning: [19.0, 22.0], criticalMax: 17.5, criticalHighMin: 29.0
  },
  igbtTempsC: {
    label: 'Температура IGBT', unit: '°C', weight: 0.14,
    arrayMax: true, normalMax: 85, warningMax: 120, criticalMin: 125
  },
  tractionMotorWindingTempsC: {
    label: 'Температура обмоток ТД', unit: '°C', weight: 0.10,
    arrayMax: true, normalMax: 120, warningMax: 135, criticalMin: 145
  },
  axleBoxTempsC: {
    label: 'Температура букс', unit: '°C', weight: 0.08,
    arrayOutlier: true, outlierDelta: 15,
    normal: [0, 70], warning: [70, 85], criticalMin: 85
  },
  insulationResistanceMohm: {
    label: 'Сопротивление изоляции', unit: 'МОм', weight: 0.10,
    normalMin: 1.0, warningMin: 0.5, criticalMax: 0.3
  },
  pantographHydraulicPressureAtm: {
    label: 'Давление токоприёмника', unit: 'атм', weight: 0.07,
    normal: [12.0, 16.0], warning: [9.0, 12.0], criticalMax: 9.0
  },
  dcLinkVoltageV: {
    label: 'Напряжение ЗПТ', unit: 'В', weight: 0.05,
    normal: [2800, 3400], warning: [2400, 2800], criticalMax: 2400
  }
};

function getStatus(key, value, def, context) {
  if (def.dynamic) {
    // Speed — dynamic threshold based on route speed limit
    const limit = context?.trackSpeedLimitKph || 80;
    if (value > limit * 1.10) return 'critical';
    if (value > limit * 0.90) return 'warning';
    return 'normal';
  }

  if (def.arraySpread) {
    const arr = Array.isArray(value) ? value : [];
    if (arr.length < 2) return 'normal';
    const spread = Math.max(...arr) - Math.min(...arr);
    if (spread >= def.criticalSpread) return 'critical';
    if (spread >= def.warningSpread) return 'warning';
    return 'normal';
  }

  if (def.arrayMax) {
    const arr = Array.isArray(value) ? value : [];
    const maxVal = arr.length ? Math.max(...arr) : 0;
    if (def.criticalMin !== undefined && maxVal >= def.criticalMin) return 'critical';
    if (def.warningMax !== undefined && maxVal >= def.warningMax) return 'warning';
    return 'normal';
  }

  if (def.arrayOutlier) {
    const arr = Array.isArray(value) ? value : [];
    // Check max value absolute
    const maxVal = arr.length ? Math.max(...arr) : 0;
    if (def.criticalMin !== undefined && maxVal >= def.criticalMin) return 'critical';
    if (def.warning && maxVal >= def.warning[0]) return 'warning';
    // Check outlier: any value > (mean of others + delta)
    if (arr.length > 1) {
      for (let i = 0; i < arr.length; i++) {
        const others = arr.filter((_, j) => j !== i);
        const avg = others.reduce((a, b) => a + b, 0) / others.length;
        if (arr[i] > avg + (def.outlierDelta || 15)) return 'warning';
      }
    }
    return 'normal';
  }

  const v = typeof value === 'number' ? value : 0;

  // Critical checks
  if (def.criticalMax !== undefined && v <= def.criticalMax) return 'critical';
  if (def.criticalMin !== undefined && v >= def.criticalMin) return 'critical';
  if (def.criticalHighMin !== undefined && v >= def.criticalHighMin) return 'critical';

  // Warning checks via explicit range
  if (def.warning && Array.isArray(def.warning)) {
    if (v >= def.warning[0] && v <= def.warning[1]) return 'warning';
  }

  // Warning via single-sided bounds
  if (def.warningMin !== undefined && v <= def.warningMin) return 'warning';
  if (def.warningMax !== undefined && v >= def.warningMax) return 'warning';

  // Fuel level special case — lower is worse
  if (def.normalMin !== undefined && v < def.normalMin) return 'warning';
  if (def.normalMax !== undefined && v > def.normalMax) return 'warning';

  return 'normal';
}

function getDisplayValue(key, value, def) {
  if (def.arraySpread) {
    const arr = Array.isArray(value) ? value : [];
    if (arr.length < 2) return 0;
    return +(Math.max(...arr) - Math.min(...arr)).toFixed(1);
  }
  if (def.arrayMax) {
    const arr = Array.isArray(value) ? value : [];
    return arr.length ? +Math.max(...arr).toFixed(1) : 0;
  }
  if (def.arrayOutlier) {
    const arr = Array.isArray(value) ? value : [];
    return arr.length ? +Math.max(...arr).toFixed(1) : 0;
  }
  return typeof value === 'number' ? +value.toFixed(2) : value;
}

function evaluateTelemetry(telemetry, locomotiveType, routeContext) {
  const defs = locomotiveType === 'KZ8A' ? KZ8A_THRESHOLDS : TE33A_THRESHOLDS;
  const alerts = [];
  const factors = [];

  for (const [key, def] of Object.entries(defs)) {
    const rawValue = telemetry[key];
    if (rawValue === undefined) continue;

    const status = getStatus(key, rawValue, def, routeContext);
    const displayValue = getDisplayValue(key, rawValue, def);

    factors.push({
      parameter: key,
      label: def.label,
      status,
      value: displayValue,
      unit: def.unit,
      weight: def.weight
    });

    if (status === 'critical' || status === 'warning') {
      const msgKey = `${key}_${status}`;
      const statusRu = { critical: 'критично', warning: 'предупреждение' };
      const msgDef = ALERT_MESSAGES[msgKey] || { message: `${def.label}: ${statusRu[status] || status}`, recommendation: 'Вести наблюдение.' };
      alerts.push({
        id: `${key}_${status}_${Date.now()}`,
        severity: status,
        parameter: key,
        label: def.label,
        message: msgDef.message,
        recommendation: msgDef.recommendation,
        value: displayValue,
        unit: def.unit
      });
    }
  }

  return { alerts, factors };
}

module.exports = { evaluateTelemetry, TE33A_THRESHOLDS, KZ8A_THRESHOLDS };
