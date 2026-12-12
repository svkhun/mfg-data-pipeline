import time
import random
import json
import os
from urllib.request import Request, urlopen
import argparse
from datetime import datetime, timedelta, timezone

# กำหนด Baseline ทางกายภาพของเครื่องจักรแต่ละประเภทสำหรับการจำลอง
MACHINE_PROFILES = {
    "CNC_A": {
        "cycle_time_range": (11.5, 14.5),
        "vibration_rms_base": 1.20,
        "bearing_temp_base": 42.0,
        "press_force_base": 95.0,
        "motor_current_base": 14.0,
        "hydraulic_pressure_base": 140.0,
    },
    "CNC_B": {
        "cycle_time_range": (14.5, 18.0),
        "vibration_rms_base": 1.60,
        "bearing_temp_base": 48.0,
        "press_force_base": 135.0,
        "motor_current_base": 18.5,
        "hydraulic_pressure_base": 155.0,
    },
    "ROBOT_ARM": {
        "cycle_time_range": (7.5, 9.5),
        "vibration_rms_base": 0.75,
        "bearing_temp_base": 36.0,
        "press_force_base": 12.0,
        "motor_current_base": 8.0,
        "hydraulic_pressure_base": 90.0,
    }
}

lines = ["LINE_01", "LINE_02"]
machines = ["CNC_A", "CNC_B", "ROBOT_ARM"]

def new_wear_state(rng):
    return {f"{line}_{machine}": rng.uniform(0.05, 0.25) for line in lines for machine in machines}


def generate_telemetry_record(line, machine, current_time, rng, machine_wear):
    m_key = f"{line}_{machine}"
    profile = MACHINE_PROFILES.get(machine, MACHINE_PROFILES["CNC_A"])
    wear = machine_wear[m_key]

    # การสะสมความสึกหรอเพิ่มขึ้นในแต่ละ Cycle (Tool Wear & Bearing Fatigue)
    wear += rng.uniform(0.001, 0.003)

    # กำหนดสถานะเครื่องจักร: ถ้าสึกหรอสูง โอกาสเกิดปัญหาและของเสียจะสูงขึ้นอย่างมีนัยสำคัญ
    if wear > 0.85:
        status_weights = [50, 20, 15, 10, 5]  # มีโอกาส Tool Change หรือ Breakdown สูง
    elif wear > 0.60:
        status_weights = [70, 10, 10, 5, 5]
    else:
        status_weights = [85, 5, 4, 3, 3]

    status = rng.choices([1, 2, 3, 4, 5], weights=status_weights)[0]

    # หากมีการบำรุงรักษา (Tool Change หรือ Maintenance) ความสึกหรอจะถูกรีเซ็ต
    if status == 2:
        machine_wear[m_key] = rng.uniform(0.02, 0.08)
        wear = machine_wear[m_key]
    else:
        machine_wear[m_key] = min(wear, 1.0)

    # คำนวณตัวแปรทางฟิสิกส์ตามสถานะและการสึกหรอ
    if status == 1:  # ทำงานปกติ
        cycle_time = round(rng.uniform(*profile["cycle_time_range"]) + (wear * 1.5), 2)

        # อิทธิพลของการสึกหรอต่อคุณภาพชิ้นงาน (Virtual Metrology Ground Truth)
        defect_prob = 0.01 + (0.40 * (wear ** 3))
        defect_units = 1 if rng.random() < defect_prob else 0
        # Ideal cycle times in the OEE mart are per unit.
        good_units = 1 - defect_units

        # ฟิสิกส์ของเซนเซอร์ขณะทำงาน
        vibration_rms = round(profile["vibration_rms_base"] * (1.0 + wear * 0.8) + rng.gauss(0, 0.05), 3)
        # Kurtosis: ปกติอยู่ที่ ~3.0 แต่ถ้าเริ่มมี Micro-crack จากการสึกหรอจะพุ่งขึ้น
        vibration_kurtosis = round(3.0 + (wear ** 2) * 4.5 + rng.uniform(-0.2, 0.4), 3)
        bearing_temp_c = round(profile["bearing_temp_base"] + (wear * 18.0) + rng.gauss(0, 0.5), 2)
        press_force_kn = round(profile["press_force_base"] * (1.0 + (wear - 0.5) * 0.15) + rng.gauss(0, 1.2), 2)
        motor_current_amp = round(profile["motor_current_base"] * (1.0 + wear * 0.35) + rng.gauss(0, 0.3), 2)
        hydraulic_pressure_bar = round(profile["hydraulic_pressure_base"] + rng.gauss(0, 1.5), 2)
    else:  # Downtime หรือมีปัญหา
        cycle_time = round(rng.uniform(15.0, 45.0), 2)
        good_units = 0
        defect_units = 0

        # ค่าเซนเซอร์เมื่อเกิด Fault
        if status == 3:  # Mechanical Jam (กระแสไฟและแรงสั่นพุ่งสูงเฉียบพลัน)
            vibration_rms = round(profile["vibration_rms_base"] * 2.5 + rng.uniform(0.5, 1.5), 3)
            vibration_kurtosis = round(rng.uniform(7.0, 14.0), 3)
            bearing_temp_c = round(profile["bearing_temp_base"] + 25.0 + rng.uniform(0, 5), 2)
            press_force_kn = round(profile["press_force_base"] * 1.6, 2)
            motor_current_amp = round(profile["motor_current_base"] * 2.2, 2)
            hydraulic_pressure_bar = round(profile["hydraulic_pressure_base"] * 0.6, 2)
        else:
            vibration_rms = round(profile["vibration_rms_base"] * 0.3, 3)
            vibration_kurtosis = round(rng.uniform(2.5, 3.2), 3)
            bearing_temp_c = round(profile["bearing_temp_base"] + rng.uniform(-2, 2), 2)
            press_force_kn = round(rng.uniform(0, 5), 2)
            motor_current_amp = round(profile["motor_current_base"] * 0.2, 2)
            hydraulic_pressure_bar = round(profile["hydraulic_pressure_base"] * 0.9, 2)

    return {
        "line_id": line, "machine_id": machine, "timestamp": current_time,
        "cycle_time_sec": cycle_time, "good_units": good_units, "defect_units": defect_units,
        "status_code": status, "vibration_rms": vibration_rms,
        "vibration_kurtosis": vibration_kurtosis, "bearing_temp_c": bearing_temp_c,
        "press_force_kn": press_force_kn, "motor_current_amp": motor_current_amp,
        "hydraulic_pressure_bar": hydraulic_pressure_bar,
    }


def send_records(api_url, records):
    request = Request(
        f"{api_url.rstrip('/')}/api/telemetry",
        data=json.dumps(records, default=datetime.isoformat).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urlopen(request, timeout=30) as response:
        result = json.load(response)
    if result["inserted"] != len(records):
        raise RuntimeError("API did not confirm every telemetry record")
    return result


def run():
    parser = argparse.ArgumentParser(description="Send synthetic production cycles to FastAPI")
    parser.add_argument("--api-url", default=os.getenv("API_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--batch-generate", type=int, default=0, help="Send N historical events and exit")
    parser.add_argument("--seed", type=int, help="Repeat the generated sequence of sensor values")
    args = parser.parse_args()
    if args.batch_generate < 0:
        parser.error("--batch-generate must be non-negative")

    rng = random.Random(args.seed)
    wear = new_wear_state(rng)

    def sample(timestamp):
        return generate_telemetry_record(rng.choice(lines), rng.choice(machines), timestamp, rng, wear)

    if args.batch_generate:
        start = datetime.now(timezone.utc) - timedelta(seconds=10 * args.batch_generate)
        for offset in range(0, args.batch_generate, 500):
            end = min(args.batch_generate, offset + 500)
            batch = [sample(start + timedelta(seconds=i * 10)) for i in range(offset, end)]
            send_records(args.api_url, batch)
            print(f"Sent {end}/{args.batch_generate} cycles")
        return

    try:
        while True:
            event = sample(datetime.now(timezone.utc))
            result = send_records(args.api_url, [event])
            print(f"#{result['last_event_id']} {event['line_id']} {event['machine_id']} "
                  f"status={event['status_code']} cycle={event['cycle_time_sec']}s", flush=True)
            time.sleep(2)
    except KeyboardInterrupt:
        print("Simulator stopped.")


if __name__ == "__main__":
    run()
