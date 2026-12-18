# K & C Store: ពិនិត្យ API របស់គម្រោងចាស់

កំណែនេះបន្តពីគម្រោង K & C Store ដើម។ Client ហៅ FastAPI ដដែល ហើយ
FastAPI ប្រើ MySQL ដដែល។ មិនបានប្ដូរទៅ SQLite ឬលុប Database ចាស់ទេ។

1. បើកម៉ាស៊ីនមេដែលបងប្រើជាមួយគម្រោងដើម។
2. ចុចពីរដង `CHECK-MYSQL.bat` រួចមើលកូដ។ វាសួរ API ក្នុងម៉ាស៊ីនតែប៉ុណ្ណោះ មិនផ្លាស់ប្ដូរទិន្នន័យ។
3. បើចាប់ផ្ដើមថ្មីជាមួយ Docker និងចង់ទុក Database ចាស់ដដែល អាន `LOCAL-REVIEW-KH.md`។
   បើប្រើ XAMPP ចាស់ ត្រូវរក្សា `.env` ចាស់ក្នុងថតគម្រោងផ្ទាល់; ZIP មិនមានលេខសម្ងាត់ទេ។

| កូដ | អ្វីដែលត្រូវពិនិត្យ |
| --- | --- |
| MYSQL_OK | API អាចភ្ជាប់ MySQL និងឃើញតារាងត្រឹមត្រូវ។ បើ Login នៅខុស សាកគណនីផ្ទាល់ខ្លួន ឬផ្ញើសារចុងក្រោយពី Terminal។ |
| APP_NOT_REACHABLE | FastAPI មិនឆ្លើយតាម port នេះ។ ពិនិត្យ Terminal ដែលបាន Run។ |
| DB_UNREACHABLE / DB_DISCONNECTED | បើក MySQL ហើយពិនិត្យ Host និង Port ក្នុង `.env`។ |
| DB_ACCESS_DENIED | ពិនិត្យ MySQL user/password និងសិទ្ធិចូល Database ក្នុងម៉ាស៊ីនផ្ទាល់។ កុំផ្ញើលេខសម្ងាត់ក្នុងឆាត។ |
| DB_NOT_FOUND | ពិនិត្យថា `MYSQL_DATABASE` ត្រូវនឹងឈ្មោះក្នុង phpMyAdmin។ |
| DB_SCHEMA_MISMATCH | Database មានតារាងខ្វះ ឬកំណែខុស។ កុំលុប កុំ reset និងកុំ import ជាន់លើទិន្នន័យចាស់។ |
| DB_AUTH_PLUGIN / DB_CHECK_FAILED | ផ្ញើកូដនេះ និងបន្ទាត់កំហុសចុងក្រោយរបស់ FastAPI មក ដោយលាក់ព័ត៌មានសម្ងាត់។ |

នៅក្នុង Terminal អាចពិនិត្យផ្ទាល់៖ `curl.exe -i http://127.0.0.1:8001/api/health`។
បើប្រើម៉ាស៊ីនសាកល្បងដាច់ដោយឡែក ប្ដូរ `8001` ទៅ `8013`។
