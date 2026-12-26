export interface AreaOption {
  value: string;
  labelAr: string;
  labelEn: string;
}

export const AREA_OPTIONS: AreaOption[] = [
  { value: 'الملكة', labelAr: 'الملكة', labelEn: 'El-Maleka' },
  { value: 'أبو زيد', labelAr: 'أبو زيد', labelEn: 'Abou Zeid' },
  { value: 'ترعة عبد العال', labelAr: 'ترعة عبد العال', labelEn: 'Teraat Abdel-Aal' },
  {
    value: 'التقسيم والشوربجي والعشرين',
    labelAr: 'التقسيم والشوربجي والعشرين',
    labelEn: 'El-Taqseem, El-Shorbagy & El-Eshreen',
  },
  { value: 'منطقة خارجهم', labelAr: 'منطقة خارجهم', labelEn: 'Outside these areas' },
];
