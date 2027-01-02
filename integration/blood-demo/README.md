# Lokalni ogledni ispit

Za ovaj razvojni primjer potreban je Blood 0.0.30 s Clangom, Python 3.12 i sastavljena aplikacija. Iz korijena repozitorija pokrenuti

```sh
node scripts/integration/sastavi.mjs
python3 integration/blood-demo/demo.py --serve
```

Otvoriti http://127.0.0.1:8085/ . Za automatsku provjeru izostaviti --serve. Test uključuje prikaz, 32 kombinacije točnih i preskočenih odgovora te pet neispravnih predaja.

Blood generira HTML i obrađuje odgovore. Ocjena i oznaka dolaze iz zaključane biblioteke modula ispiti. Python sastavlja izvršnu datoteku u privremenoj mapi i služi kao lokalni HTTP poslužitelj. Pitanja su sintetička. Ogledni ispit ne pristupa stvarnim korisnicima ili bazi i ne smije se koristiti kao javni ispitni poslužitelj.
