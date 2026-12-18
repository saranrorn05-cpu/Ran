# K & C Store: សាកល្បងលើ Windows

បើក Docker Desktop ហើយចាំឲ្យដំណើរការ។ ស្រាយ ZIP ទៅថតថ្មី បើកថតនោះក្នុង VS Code និងរត់ក្នុង PowerShell៖

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\START-LOCAL-REVIEW.ps1
```

លើកដំបូង វាសួរអ៊ីមែល និងលេខសម្ងាត់ដែលអ្នកកំណត់ផ្ទាល់ សម្រាប់ Admin, Farm Manager, Staff និង Customer។ ប្រើអ៊ីមែលខុសៗគ្នាសម្រាប់តួនាទីទាំងបួន។ ចូលនៅ http://127.0.0.1:8013/login ។ ចុចតួនាទីដើម្បីឃើញសេចក្តីណែនាំ បន្ទាប់មកបញ្ចូលគណនីរបស់អ្នក។ តួនាទីត្រូវបានកំណត់ពីគណនីនៅម៉ាស៊ីនមេ មិនមែនពីប៊ូតុងទេ។

- កំណែនេះដំណើរការតែក្នុងម៉ាស៊ីនអ្នក ហើយប្រើ MySQL 8.4 ដាច់ដោយឡែក។ វាមិនកែ ឬលុបមូលដ្ឋានទិន្នន័យចាស់ និងមិនកាន់ port 3306 របស់ XAMPP ទេ។
- ទំនិញលំនាំដើមជាទិន្នន័យសាកល្បង។ កុំប្រើដើម្បីបង់ប្រាក់ពិត។
- **Register / Forgot Password:** លេខ OTP សាកល្បងនឹងបង្ហាញនៅ http://127.0.0.1:8026/ ។ មិនផ្ញើទៅអ៊ីមែលពិតទេ។
- **Google Login:** សម្រាប់គណនី Customer ដែល Google បានផ្ទៀងផ្ទាត់។ បង្កើត OAuth Client ប្រភេទ Web application ហើយកំណត់ redirect URI ជា `http://127.0.0.1:8013/api/auth/google/callback`។ ដាក់ `KC_REVIEW_GOOGLE_CLIENT_ID` និង `KC_REVIEW_GOOGLE_CLIENT_SECRET` ក្នុង `.env.local-review` លើម៉ាស៊ីនអ្នក រួចរត់ស្គ្រីបឡើងវិញ។ កុំផ្ញើសោសម្ងាត់ក្នុងឆាត។ Admin, Farm Manager និង Staff ចូលដោយគណនីផ្ទាល់ខ្លួន មិនឲ្យប៊ូតុង Google ប្ដូរសិទ្ធិទេ។
- បើចង់ជួសជុលការតភ្ជាប់ទៅ **Database ចាស់** សូមផ្ញើសារកំហុស Terminal នៃម៉ាស៊ីនដើម ដោយមិនផ្ញើលេខសម្ងាត់ ឬឯកសារ .env។

## បើក phpMyAdmin
ចូល http://127.0.0.1:8083/ ។ ប្រើឈ្មោះ MySQL `kc_review` និងតម្លៃ `KC_REVIEW_DB_PASSWORD` ពីឯកសារ `.env.local-review` លើម៉ាស៊ីនអ្នក។ វាមិនមែនជាលេខសម្ងាត់ចូល Admin ទេ។ បន្ទាប់មកជ្រើស `kc_store_local_review`។ FastAPI ភ្ជាប់ MySQL នេះរួចតាម Compose ហើយ មិនត្រូវ import ឯកសារ SQL ឬប្ដូរអ្វីក្នុង XAMPP ចាស់ទេ។

បើត្រូវភ្ជាប់ទៅ Database ចាស់ដែលឃើញក្នុង phpMyAdmin របស់ XAMPP ជំនួសវិញ អាន README ផ្នែក **MySQL / phpMyAdmin migration** ហើយប្រើការកំណត់ MySQL ចាស់ក្នុង `.env` ផ្ទាល់ខ្លួន។ កុំយកតារាងចាស់ទៅ Import ពីលើ Database ថ្មី ហើយកុំលុបតារាងចាស់។
