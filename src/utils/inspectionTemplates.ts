import { InspectionChecklistItem, InspectionTemplateType, VehicleType } from '../types/erp';

export const INSPECTION_TEMPLATES: Record<InspectionTemplateType, Array<{ group: string; label: string }>> = {
  'Car (ICE)': [
    { group: 'Engine & Fluids', label: 'Engine oil level & condition' },
    { group: 'Engine & Fluids', label: 'Coolant level & hoses' },
    { group: 'Engine & Fluids', label: 'Brake & power steering fluid' },
    { group: 'Engine & Fluids', label: 'Air & cabin filter condition' },
    { group: 'Brakes & Suspension', label: 'Front brake pads / discs' },
    { group: 'Brakes & Suspension', label: 'Rear brake shoes / pads' },
    { group: 'Brakes & Suspension', label: 'Shocks, struts & bushings' },
    { group: 'Tires & Steering', label: 'Tire tread depth & pressure (4+1)' },
    { group: 'Tires & Steering', label: 'Wheel alignment & play' },
    { group: 'Electrical & Safety', label: 'Battery health & terminals' },
    { group: 'Electrical & Safety', label: 'Headlights, indicators & brake lights' },
    { group: 'Electrical & Safety', label: 'Wipers, washer & horn' },
    { group: 'Electrical & Safety', label: 'AC cooling & defogger' },
    { group: 'Underbody & Drive', label: 'Clutch bite & gearbox leaks' },
  ],
  'Bike / Scooter': [
    { group: 'Engine & Drive', label: 'Engine oil level & color' },
    { group: 'Engine & Drive', label: 'Chain tension, lube & sprockets' },
    { group: 'Engine & Drive', label: 'Spark plug & air filter' },
    { group: 'Engine & Drive', label: 'CVT belt / clutch free-play' },
    { group: 'Brakes & Wheels', label: 'Front brake pad / disc wear' },
    { group: 'Brakes & Wheels', label: 'Rear brake shoe / drum' },
    { group: 'Brakes & Wheels', label: 'Tire tread & pressure (F/R)' },
    { group: 'Suspension', label: 'Front fork oil seals & play' },
    { group: 'Suspension', label: 'Rear shock absorber' },
    { group: 'Electrical', label: 'Battery voltage & self-start' },
    { group: 'Electrical', label: 'Headlamp, tail, horn & indicators' },
    { group: 'Controls', label: 'Throttle, brake levers & mirrors' },
  ],
  'EV (Electric)': [
    { group: 'HV Battery & BMS', label: 'State of Health (SoH) & cell balance' },
    { group: 'HV Battery & BMS', label: 'Charging port & lock latch' },
    { group: 'HV Battery & BMS', label: 'Underbody battery shield integrity' },
    { group: 'Thermal & Cooling', label: 'Battery / inverter coolant level' },
    { group: 'Thermal & Cooling', label: 'Radiator fan & cooling ducts' },
    { group: 'Motor & Drive', label: 'Drive unit noise & leaks' },
    { group: 'Motor & Drive', label: 'Regenerative braking response' },
    { group: '12V Aux & Software', label: '12V auxiliary battery health' },
    { group: '12V Aux & Software', label: 'OBD / BMS fault codes scan' },
    { group: '12V Aux & Software', label: 'Charging cable & portable EVSE' },
    { group: 'Brakes & Tires', label: 'Brake pads (corrosion check)' },
    { group: 'Brakes & Tires', label: 'EV-rated tire tread & pressure' },
    { group: 'Safety', label: 'Cabin filter, lights & wipers' },
  ],
};

export function defaultTemplateForVehicle(vehicleType: VehicleType): InspectionTemplateType {
  if (vehicleType === 'Bike' || vehicleType === 'Scooter') return 'Bike / Scooter';
  return 'Car (ICE)';
}

export function buildInspectionItems(templateType: InspectionTemplateType): InspectionChecklistItem[] {
  return INSPECTION_TEMPLATES[templateType].map((entry, idx) => ({
    id: `${templateType.slice(0, 3).toUpperCase()}-${idx + 1}`,
    group: entry.group,
    label: entry.label,
    status: 'Pass',
    note: '',
  }));
}
