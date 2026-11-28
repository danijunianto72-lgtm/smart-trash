#include <WiFi.h>
#include <WebServer.h>
#include <ESP32Servo.h>

// PENGATURAN WIFI (GANTI SESUAI WIFI ANDA)
const char* ssid     = "AFWANI";
const char* password = "TARUNA2025";

WebServer server(80);

// PIN SENSOR 1 (DETEKSI TANGAN)
#define TRIG1 5
#define ECHO1 18

// PIN SENSOR 2 (KAPASITAS SAMPAH)
#define TRIG2 21
#define ECHO2 19

// PIN BUZZER, LED, DAN SERVO
#define BUZZER    25
#define LED_PIN   26
#define SERVO_PIN 13

Servo servoSampah;

// PENGATURAN JARAK (dalam cm)
const float BATAS_TANGAN = 20.0;
const float JARAK_KOSONG = 18.5;
const float JARAK_PENUH  = 5.0;

// PENGATURAN SERVO
const int SUDUT_BUKA  = 90;
const int SUDUT_TUTUP = 0;
const unsigned long DURASI_BUKA = 3000;

// VARIABEL WAKTU & STATUS
unsigned long waktuDeteksi = 0;
unsigned long waktuBuzzer  = 0;

bool statusServo  = false;
bool statusBuzzer = false;
bool manualBuka   = false;

float jarakTangan = -1;
float jarakSampah = -1;
int kapasitas     = 0;

// FUNGSI SENSOR & SERVO
float bacaJarak(int trig, int echo) {
  digitalWrite(trig, LOW);
  delayMicroseconds(2);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);

  long durasi = pulseIn(echo, HIGH, 30000);
  if (durasi == 0) return -1;

  return durasi * 0.0343 / 2.0;
}

int hitungKapasitas(float jarak) {
  if (jarak < 0) return -1;
  float hasil = ((JARAK_KOSONG - jarak) / (JARAK_KOSONG - JARAK_PENUH)) * 100.0;
  return constrain((int)hasil, 0, 100);
}

void bukaTutup() {
  servoSampah.write(SUDUT_BUKA);
  statusServo = true;
}

void tutupTutup() {
  servoSampah.write(SUDUT_TUTUP);
  statusServo = false;
  manualBuka  = false;
}

// HANDLER API ENDPOINT
void handleRoot() {
  server.send(200, "text/plain", "API Smart Trash Bin Aktif!");
}

void handleData() {
  bool alarmAktif = (kapasitas >= 90);
  String json = "{";
  json += "\"kapasitas\":" + String(kapasitas) + ",";
  json += "\"jarak\":" + String(jarakSampah) + ",";
  json += "\"tutupTerbuka\":" + String(statusServo ? "true" : "false") + ",";
  json += "\"alarmAktif\":" + String(alarmAktif ? "true" : "false");
  json += "}";
  server.send(200, "application/json", json);
}

void handleServo() {
  if (server.hasArg("aksi")) {
    String aksi = server.arg("aksi");
    if (aksi == "buka") {
      bukaTutup();
      manualBuka = true;
      Serial.println(">>> WEB: Tutup dibuka manual");
    } else if (aksi == "tutup") {
      tutupTutup();
      Serial.println(">>> WEB: Tutup ditutup manual");
    }
  }
  server.send(200, "text/plain", "OK");
}

// SETUP
void setup() {
  Serial.begin(115200);

  pinMode(TRIG1, OUTPUT);
  pinMode(ECHO1, INPUT);
  pinMode(TRIG2, OUTPUT);
  pinMode(ECHO2, INPUT);

  pinMode(BUZZER, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(BUZZER, LOW);
  digitalWrite(LED_PIN, LOW);

  ESP32PWM::allocateTimer(0);
  servoSampah.setPeriodHertz(50);
  servoSampah.attach(SERVO_PIN, 500, 2400);
  tutupTutup();

  Serial.print("Menghubungkan ke Wi-Fi: ");
  Serial.println(ssid);
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWi-Fi Terhubung!");
  Serial.print("Catat IP ESP32 ini untuk dimasukkan ke script.js: http://");
  Serial.println(WiFi.localIP());

  // AKTIFKAN CORS AGAR BISA DIAKSES DARI VSCODE / LIVE SERVER
  server.enableCORS(true);

  server.on("/", handleRoot);
  server.on("/data", handleData);
  server.on("/servo", handleServo);
  server.begin();
}

// LOOP UTAMA
void loop() {
  server.handleClient();

  // 1. SENSOR 1: DETEKSI TANGAN
  jarakTangan = bacaJarak(TRIG1, ECHO1);

  if (jarakTangan > 0 && jarakTangan <= BATAS_TANGAN) {
    waktuDeteksi = millis();
    if (!statusServo) {
      bukaTutup();
      manualBuka = false;
      Serial.println(">>> TANGAN TERDETEKSI: Tutup Terbuka");
    }
  }

  if (statusServo && !manualBuka && (millis() - waktuDeteksi >= DURASI_BUKA)) {
    tutupTutup();
    Serial.println(">>> WAKTU HABIS: Tutup Tertutup");
  }

  delay(40);

  // 2. SENSOR 2: KAPASITAS SAMPAH & BUZZER/LED
  jarakSampah = bacaJarak(TRIG2, ECHO2);
  kapasitas   = hitungKapasitas(jarakSampah);

  if (kapasitas >= 0) {
    if (kapasitas >= 90) {
      if (millis() - waktuBuzzer >= 500) {
        statusBuzzer = !statusBuzzer;
        digitalWrite(BUZZER, statusBuzzer ? HIGH : LOW);
        digitalWrite(LED_PIN, statusBuzzer ? HIGH : LOW);
        waktuBuzzer = millis();
      }
    } else {
      digitalWrite(BUZZER, LOW);
      digitalWrite(LED_PIN, LOW);
      statusBuzzer = false;
    }
  } else {
    digitalWrite(BUZZER, LOW);
    digitalWrite(LED_PIN, LOW);
    statusBuzzer = false;
  }

  delay(50);
}