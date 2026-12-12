const labels: Record<string, [string, string]> = {
  cycle_time_sec: ['เวลาต่อรอบ', 'Cycle time'],
  vibration_rms: ['แรงสั่นสะเทือน RMS', 'Vibration RMS'],
  vibration_kurtosis: ['เคอร์โทซิสของแรงสั่น', 'Vibration kurtosis'],
  bearing_temp_c: ['อุณหภูมิแบริ่ง', 'Bearing temperature'],
  press_force_kn: ['แรงกด', 'Press force'],
  motor_current_amp: ['กระแสมอเตอร์', 'Motor current'],
  hydraulic_pressure_bar: ['แรงดันไฮดรอลิก', 'Hydraulic pressure'],
  vibration_rms_roll_mean_5: ['แรงสั่นเฉลี่ย 5 รอบ', '5-cycle mean vibration'],
  vibration_rms_roll_std_5: ['ส่วนเบี่ยงเบนมาตรฐานแรงสั่น 5 รอบ', '5-cycle vibration standard deviation'],
  bearing_temp_c_roll_mean_5: ['อุณหภูมิเฉลี่ย 5 รอบ', '5-cycle mean temperature'],
  motor_current_amp_roll_mean_5: ['กระแสเฉลี่ย 5 รอบ', '5-cycle mean current'],
  vibration_delta_1: ['ผลต่างแรงสั่นจากรอบก่อน', 'Vibration change'],
  temp_delta_1: ['ผลต่างอุณหภูมิจากรอบก่อน', 'Temperature change'],
  motor_current_delta_1: ['ผลต่างกระแสจากรอบก่อน', 'Current change'],
  crest_factor_est: ['แรงสั่นเทียบค่าเฉลี่ย', 'Vibration relative to mean'],
  energy_proxy: ['ดัชนีโหลดโดยประมาณ', 'Load proxy'],
};

export const featureLabel = (key: string, lang: 'th' | 'en') => labels[key]?.[lang === 'th' ? 0 : 1] ?? key;
