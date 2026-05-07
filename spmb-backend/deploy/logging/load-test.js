import http from 'k6/http';
import { sleep, check, group } from 'k6';

// Blitzkrieg Mode: 1 Menit, 1000 VU (Sangat Cepat & Intens)
export const options = {
  stages: [
    { duration: '10s', target: 500 },  // Ramp-up cepat
    { duration: '40s', target: 1000 }, // Hajar 1000 VU
    { duration: '10s', target: 0 },    // Ramp-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'], // Target gagal di bawah 1%
    http_req_duration: ['p(95)<1000'], 
  },
};

// Target Staging Server
const BASE_URL = 'http://192.168.100.254:8080/api/v1';

export default function () {
  group('Homepage Load', function () {
    const responses = http.batch([
      // Tambahin ?jenjang=SMP biar nggak kena Error 400
      ['GET', `${BASE_URL}/info/jalur/active?jenjang=SMP`],
      ['GET', `${BASE_URL}/info/statistics`],
      ['GET', `${BASE_URL}/info/timeline`],
      ['GET', `${BASE_URL}/info/faq`],
      ['GET', `${BASE_URL}/info/schools/popular?jenjang=SMP`]
    ]);
    
    check(responses[0], { 'Active Jalur OK': (r) => r.status === 200 });
    check(responses[1], { 'Stats OK': (r) => r.status === 200 });
  });

  sleep(0.5);

  group('Search School', function () {
    const res = http.get(`${BASE_URL}/sekolah/quota?jenjang=SMP`);
    check(res, { 'School quota OK': (r) => r.status === 200 });
  });

  sleep(0.5);
}
