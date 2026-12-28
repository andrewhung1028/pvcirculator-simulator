type MasterData = {opex: Array<Record<string, any>>};

export const businessCaseDefaultPanels = 5000;
export const businessCaseDefaultShiftsPerLine = 3;
export const defaultPanelsParameter = "DEFAULT_PANELS_PER_MONTH";
export const shiftsPerLineParameter = "SHIFTS_PER_LINE_LIMIT";

export function businessCaseOpexValue(rows: MasterData["opex"], parameter: string, countryCode: string) {
  const row = rows.find(row => row.active && row.countryCode === countryCode
    && [parameter, `${countryCode}-${parameter}`].includes(row.parameter.trim().toUpperCase()));
  return row?.value;
}

export function businessCasePositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function defaultPanelsForRegion(data: any, region?: Record<string, any>) {
  if (region?.code === 'JP' && Number.isFinite(data?.japan?.defaultPanels) && data.japan.defaultPanels > 0)
    return data.japan.defaultPanels;
  const value = region && businessCaseOpexValue(data?.opex ?? [], defaultPanelsParameter, region.countryCode);
  return businessCasePositiveInteger(value) ? value : businessCaseDefaultPanels;
}
