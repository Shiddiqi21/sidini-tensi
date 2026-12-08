/**
 * SiDini-Tensi Expert System v2
 * Logika Skrining Hipertensi untuk Tenaga Kesehatan (Nakes)
 * Output: IMT, Status HT, Komplikasi, Rekomendasi Intervensi & Follow-Up
 */

class HypertensionScreening {
    constructor(data) {
        this.data = data;
    }

    // ===================== IMT (ASIA PASIFIK) =====================
    calculateIMT() {
        const h = this.data.tinggiBadan / 100;
        const w = this.data.beratBadan;
        if (h <= 0 || w <= 0) return { nilai: 0, kategori: '-' };

        const imt = w / (h * h);
        let kategori = '';
        if (imt < 18.5) kategori = 'Kurus';
        else if (imt < 23) kategori = 'Normal';
        else if (imt < 25) kategori = 'Gemuk';
        else if (imt < 30) kategori = 'Obesitas Tipe 1';
        else kategori = 'Obesitas Tipe 2';

        return { nilai: parseFloat(imt.toFixed(1)), kategori };
    }

    // ===================== KLASIFIKASI TEKANAN DARAH =====================
    // Sumber: JNC 8 (Dewasa/Lansia) + Tabel Klasifikasi HT Anak (≥13 tahun)
    classifyBP() {
        const sys = parseInt(this.data.sistolik);
        const dia = parseInt(this.data.diastolik);
        const age = parseInt(this.data.umur) || 0;
        if (!sys || !dia) return { kode: 'unknown', label: 'Data Tidak Lengkap' };

        // ---- ANAK USIA < 13 TAHUN ----
        if (age < 13) {
            if (sys >= 140) return { kode: 'ht2', label: 'Hipertensi Tingkat 2 (Anak)' };
            if (sys >= 130) return { kode: 'ht1', label: 'Hipertensi Tingkat 1 (Anak)' };
            if (sys >= 120) return { kode: 'preht', label: 'Pre-hipertensi (Anak)' };
            return { kode: 'normal', label: 'Normal (Anak)' };
        }

        // ---- REMAJA USIA 13-17 TAHUN ----
        if (age < 18) {
            if (sys >= 140) return { kode: 'ht2', label: 'Hipertensi Tingkat 2' };
            if (sys >= 130) return { kode: 'ht1', label: 'Hipertensi Tingkat 1' };
            if (sys >= 120) return { kode: 'preht', label: 'Pre-hipertensi' };
            return { kode: 'normal', label: 'Normal' };
        }

        // ---- DEWASA (≥ 18 TAHUN) — Klasifikasi berdasarkan Sistolik ----
        if (sys >= 160) return { kode: 'ht2', label: 'Hipertensi Tahap 2' };
        if (sys >= 140) return { kode: 'ht1', label: 'Hipertensi Tahap 1' };
        if (sys >= 120) return { kode: 'preht', label: 'Pre-hipertensi' };
        return { kode: 'normal', label: 'Normal' };
    }

    // ===================== STATUS HIPERTENSI =====================
    // 3 Status: "Bukan Hipertensi", "Terkontrol", "Tidak Terkontrol"
    determineHTStatus(bpClass) {
        const hasHistoryHT = this.data.riwayatHT === 'ya';
        const onMedication = this.data.minumObatHT === 'ya';
        const keteraturan = this.data.keteraturanObat || (onMedication ? 'teratur' : 'tidak_minum');
        const isHTNow = (bpClass.kode === 'ht1' || bpClass.kode === 'ht2');

        // 1. Bukan penderita HT: Tidak punya riwayat DAN tekanan darah saat ini tidak tinggi
        if (!hasHistoryHT && !isHTNow) {
            return 'Bukan Hipertensi';
        }

        // 2. Punya riwayat HT dan rutin minum obat secara teratur (serta tidak sedang HT tinggi jika keteraturan tidak teratur)
        if (hasHistoryHT && onMedication && keteraturan !== 'tidak_teratur') {
            return 'Terkontrol';
        }

        // 3. Tidak Terkontrol = punya riwayat HT tapi tidak minum obat / minum obat tidak teratur,
        //    ATAU baru pertama kali ditemukan tekanan darah tinggi (HT baru)
        return 'Tidak Terkontrol';
    }

    // ===================== SKOR RISIKO =====================
    calculateRiskScore(imt, bpClass) {
        let score = 0;

        // Usia
        if (this.data.umur >= 55) score += 2;
        else if (this.data.umur >= 45) score += 1;

        // IMT
        if (imt.kategori === 'Obesitas Tipe 2') score += 3;
        else if (imt.kategori === 'Obesitas Tipe 1') score += 2;
        else if (imt.kategori === 'Gemuk') score += 1;

        // Tekanan Darah
        if (bpClass.kode === 'ht2') score += 4;
        else if (bpClass.kode === 'ht1') score += 2;
        else if (bpClass.kode === 'preht') score += 1;

        // Riwayat keluarga
        if (this.data.riwayatKeluarga === 'yes') score += 2;

        // Komorbiditas (Diabetes/Ginjal/Jantung)
        if (Array.isArray(this.data.komorbiditas) && this.data.komorbiditas.length > 0) score += 3;
        else if (this.data.komorbiditas === 'yes') score += 3;

        // Merokok
        if (this.data.merokok === 'active') score += 2;
        else if (this.data.merokok === 'passive') score += 1;

        // Alkohol
        if (this.data.alkohol === 'ya') score += 2;

        // Pola Makan Asin
        if (this.data.polaGaram === 'high') score += 2;
        else if (this.data.polaGaram === 'medium') score += 1;

        // Aktivitas Fisik dan Olahraga
        if (this.data.aktivitasFisik === 'rare') score += 2;
        else if (this.data.aktivitasFisik === 'moderate') score += 1;

        // Keteraturan Minum Obat (jika minum obat tapi tidak teratur)
        if (this.data.minumObatHT === 'ya' && this.data.keteraturanObat === 'tidak_teratur') {
            score += 2;
        }

        // Penggunaan Obat / Terapi Pemicu Kenaikan TD
        const terapiList = Array.isArray(this.data.terapiSaatIni) ? this.data.terapiSaatIni : [];
        const hasTerapiPemicu = terapiList.length > 0 || (this.data.terapiSaatIniLainnya && String(this.data.terapiSaatIniLainnya).trim() !== '');
        if (hasTerapiPemicu) score += 1;

        // Riwayat Kehamilan & Kontrasepsi (Pasien Perempuan)
        if (this.data.jenisKelamin === 'female') {
            if (this.data.kehamilan === 'ya' && (bpClass.kode === 'ht1' || bpClass.kode === 'ht2')) score += 2;
            else if (this.data.kehamilan === 'riwayat') score += 1;
            if (this.data.kontrasepsi === 'hormonal' && (bpClass.kode === 'ht1' || bpClass.kode === 'ht2' || bpClass.kode === 'preht')) score += 1;
        }

        // Faktor Stres (1 poin per faktor)
        if (Array.isArray(this.data.stress) && this.data.stress.length > 0) {
            score += this.data.stress.length;
        }

        return score;
    }

    // ===================== RISIKO KARDIOVASKULAR (WHO 2020) =====================
    assessComplications(bpClass, imt) {
        const komplikasi = [];
        const sys = parseInt(this.data.sistolik) || 120;
        const bmi = imt.nilai || 22;
        const age = parseInt(this.data.umur) || 40;
        const isSmoker = this.data.merokok === 'active';
        const isMale = this.data.jenisKelamin === 'male';

        // Base score mapped roughly to WHO 2020 SEAR Non-Lab Chart
        let base = 1;
        if (age >= 70) base = isMale ? (isSmoker ? 15 : 11) : (isSmoker ? 14 : 10);
        else if (age >= 65) base = isMale ? (isSmoker ? 11 : 8) : (isSmoker ? 11 : 7);
        else if (age >= 60) base = isMale ? (isSmoker ? 8 : 5) : (isSmoker ? 8 : 5);
        else if (age >= 55) base = isMale ? (isSmoker ? 6 : 4) : (isSmoker ? 6 : 3);
        else if (age >= 50) base = isMale ? (isSmoker ? 4 : 2) : (isSmoker ? 5 : 2);
        else if (age >= 45) base = isMale ? (isSmoker ? 3 : 2) : (isSmoker ? 4 : 2);
        else base = isMale ? (isSmoker ? 2 : 1) : (isSmoker ? 3 : 1);

        // Multipliers for SBP and BMI
        let sbpMult = 1.0;
        if (sys >= 180) sbpMult = 2.6;
        else if (sys >= 160) sbpMult = 2.0;
        else if (sys >= 140) sbpMult = 1.5;
        else if (sys >= 120) sbpMult = 1.2;

        let bmiMult = 1.0;
        if (bmi >= 35) bmiMult = 1.6;
        else if (bmi >= 30) bmiMult = 1.4;
        else if (bmi >= 25) bmiMult = 1.2;
        else if (bmi >= 20) bmiMult = 1.1;

        let riskPercent = Math.round(base * sbpMult * bmiMult);

        // Categorize
        let level = '';
        let desc = '';
        let displayPercent = riskPercent >= 30 ? '≥30%' : (riskPercent < 1 ? '<1%' : riskPercent + '%');

        if (riskPercent >= 30) {
            level = displayPercent + ' (Sangat Tinggi)';
            desc = 'Risiko fatal kardiovaskular dalam 10 tahun sangat tinggi (Merah Tua). Segera rujuk dan mulai terapi intensif.';
        } else if (riskPercent >= 20) {
            level = displayPercent + ' (Tinggi)';
            desc = 'Risiko tinggi (Merah). Intervensi gaya hidup ketat dan terapi farmakologis diperlukan.';
        } else if (riskPercent >= 10) {
            level = displayPercent + ' (Sedang)';
            desc = 'Risiko sedang (Jingga). Pemantauan rutin dan modifikasi gaya hidup.';
        } else if (riskPercent >= 5) {
            level = displayPercent + ' (Kuning)';
            desc = 'Risiko rendah-sedang (Kuning). Tingkatkan gaya hidup sehat.';
        } else {
            level = displayPercent + ' (Rendah)';
            desc = 'Risiko rendah (Hijau). Pertahankan gaya hidup sehat.';
        }

        komplikasi.push({ 
            organ: 'Risiko Kardiovaskular (WHO)', 
            level: level, 
            desc: desc 
        });

        return komplikasi;
    }

    // ===================== REKOMENDASI =====================
    generateRecommendations(statusHT, bpClass, imt, komplikasi, riskScore) {
        const intervensi = [];
        const followUp = [];
        const rujukanSegera = [];
        const rujukanLainnya = [];

        const sys = parseInt(this.data.sistolik) || 0;
        const dia = parseInt(this.data.diastolik) || 0;
        const age = parseInt(this.data.umur) || 0;
        const isFemale = this.data.jenisKelamin === 'female';
        const isHTNow = (bpClass.kode === 'ht1' || bpClass.kode === 'ht2');
        const hasHistoryHT = this.data.riwayatHT === 'ya';
        const hasDiabetes = (Array.isArray(this.data.komorbiditas) && this.data.komorbiditas.includes('Diabetes')) || this.data.komorbiditas === 'yes';
        const hasGinjal = (Array.isArray(this.data.komorbiditas) && this.data.komorbiditas.includes('Ginjal'));
        const hasKomorbid = (Array.isArray(this.data.komorbiditas) && this.data.komorbiditas.length > 0) || this.data.komorbiditas === 'yes';
        const hasKomplikasiHT = Array.isArray(this.data.komplikasiHT) && this.data.komplikasiHT.length > 0;

        // Terapi/obat yang sedang dijalani saat ini
        const terapiArr = Array.isArray(this.data.terapiSaatIni) ? [...this.data.terapiSaatIni] : [];
        if (this.data.terapiSaatIniLainnya && String(this.data.terapiSaatIniLainnya).trim() !== '') {
            terapiArr.push(String(this.data.terapiSaatIniLainnya).trim());
        }

        // --- Intervensi berdasarkan kondisi ---
        // 1. Target Tekanan Darah (selalu tampil untuk pasien HT / riwayat HT)
        if (isHTNow || hasHistoryHT) {
            let targetNote = '< 140/90 mmHg tercapai dalam waktu 3 bulan';
            if (hasDiabetes || hasGinjal) {
                targetNote += ' (atau < 130/80 mmHg bila dapat ditoleransi)';
            }
            intervensi.push(`Target Tekanan Darah: ${targetNote}. Evaluasi respons terapi dan modifikasi gaya hidup secara berkala.`);
        }

        // 2. Berat Badan & IMT
        if (imt.kategori.includes('Obesitas') || imt.kategori === 'Gemuk') {
            const tinggiM = this.data.tinggiBadan / 100;
            const bbIdeal = parseFloat((23 * tinggiM * tinggiM).toFixed(1)); // Target IMT 23 (batas atas normal Asia Pasifik)
            const bbSekarang = this.data.beratBadan;
            const selisih = parseFloat((bbSekarang - bbIdeal).toFixed(1));
            if (selisih > 0) {
                intervensi.push(`Penurunan berat badan: BB saat ini ${bbSekarang} kg, BB ideal ≤ ${bbIdeal} kg. Target turunkan ${selisih} kg secara bertahap (0.5-1 kg/minggu) dalam 6 bulan pertama.`);
            } else {
                intervensi.push('Jaga berat badan: Pertahankan berat badan pada rentang IMT normal (18.5-23 kg/m²).');
            }
            intervensi.push('Jaga berat badan: Batasi porsi makan berlebih dan tingkatkan aktivitas fisik dan olahraga (Cegah Obesitas).');
        }

        if (this.data.polaGaram === 'high') {
            intervensi.push('Diet rendah garam (DASH Diet): Batasi asupan garam < 5g per hari (maks 1 sdt). Perbanyak sayuran dan buah segar.');
        }

        if (this.data.aktivitasFisik === 'rare') {
            intervensi.push('Aktivitas fisik dan olahraga: Lakukan olahraga aerobik secara regular (≥30 menit olahraga moderat dinamis 5-7 kali/minggu).');
        } else if (this.data.aktivitasFisik === 'moderate') {
            intervensi.push('Aktivitas fisik dan olahraga: Tingkatkan frekuensi olahraga menjadi ≥30 menit sebanyak 5-7 kali/minggu secara bertahap.');
        }

        if (this.data.merokok === 'active') {
            intervensi.push('Edukasi Berhenti Merokok: Sangat mendesak. Hentikan rokok secara total dan rujuk ke layanan konseling berhenti merokok.');
        } else if (this.data.merokok === 'passive') {
            intervensi.push('Edukasi Merokok (Perokok Pasif): Hindari paparan asap rokok di lingkungan rumah maupun tempat kerja.');
        }

        if (this.data.alkohol === 'ya') {
            intervensi.push('Berhenti konsumsi alkohol: Alkohol meningkatkan tekanan darah secara signifikan.');
        }

        if (Array.isArray(this.data.stress) && this.data.stress.length > 0) {
            intervensi.push(`Manajemen Stres (${this.data.stress.join(', ')}): Anjurkan metode relaksasi, koping stres positif, atau rujuk ke layanan konseling jika diperlukan.`);
        }

        // 3. Penggunaan Obat / Terapi Saat Ini (Hipertensi diinduksi obat)
        if (terapiArr.length > 0) {
            intervensi.push(`Evaluasi Penggunaan Obat/Terapi Saat Ini (${terapiArr.join(', ')}): Obat/terapi ini berpotensi menaikkan tekanan darah. Konsultasikan ke dokter untuk evaluasi penyesuaian terapi dan pemantauan TD lebih ketat.`);
        }

        // 4. Riwayat Kehamilan & Penggunaan Kontrasepsi (Perempuan)
        if (isFemale) {
            if (this.data.kehamilan === 'ya') {
                if (isHTNow || sys >= 140 || dia >= 90) {
                    intervensi.push('Hipertensi dalam Kehamilan: Waspadai tanda bahaya preeklampsia (sakit kepala hebat, pandangan kabur, nyeri ulu hati, bengkak). Hindari ACE-i/ARB; segera konsultasi ke dokter/Sp.OG untuk terapi antihipertensi yang aman bagi kehamilan.');
                } else {
                    intervensi.push('Pemantauan Kehamilan: Lakukan pemeriksaan tekanan darah secara rutin pada setiap kunjungan ANC untuk deteksi dini hipertensi gestasional/preeklampsia.');
                }
            } else if (this.data.kehamilan === 'riwayat') {
                intervensi.push('Riwayat Hipertensi Kehamilan / Preeklampsia: Pasien memiliki risiko jangka panjang lebih tinggi untuk hipertensi kronis dan penyakit kardiovaskular; lakukan pemantauan TD berkala.');
            }

            if (this.data.kontrasepsi === 'hormonal') {
                intervensi.push('Evaluasi Penggunaan Kontrasepsi (Pil KB Kombinasi/Estrogen): Kontrasepsi mengandung estrogen dapat meningkatkan tekanan darah. Pertimbangkan konsultasi dokter/bidan untuk beralih ke metode non-hormonal (IUD) atau progestin-only terutama bila TD tinggi.');
            } else if (this.data.kontrasepsi === 'suntik_implan' && isHTNow) {
                intervensi.push('Pemantauan Kontrasepsi Hormonal (Suntik/Implan): Pantau tekanan darah berkala bersama dokter/bidan selama penggunaan kontrasepsi hormonal.');
            }
        }

        // 5. Terapi Farmakologis & Keteraturan Minum Obat
        if (bpClass.kode === 'ht2') {
            intervensi.push('Terapi Farmakologis: Obat antihipertensi sangat disarankan bersama modifikasi gaya hidup. Target TD < 140/90 mmHg tercapai dalam waktu 3 bulan. Rujuk ke dokter.');
        } else if (bpClass.kode === 'ht1') {
            intervensi.push('Evaluasi Gaya Hidup / Terapi Obat: Terapkan modifikasi gaya hidup ketat dan pertimbangkan terapi obat antihipertensi sesuai penilaian dokter. Target TD < 140/90 mmHg tercapai dalam waktu 3 bulan.');
        } else if (bpClass.kode === 'preht') {
            intervensi.push('Modifikasi Gaya Hidup: Perubahan gaya hidup (DASH diet, aktivitas fisik dan olahraga, kelola stres) sangat direkomendasikan untuk mencegah progresi menjadi hipertensi.');
        }

        if (this.data.minumObatHT === 'ya' && this.data.keteraturanObat === 'tidak_teratur') {
            intervensi.push('Keteraturan Minum Obat (Tidak Teratur): Edukasi pasien untuk minum obat antihipertensi secara teratur setiap hari sesuai anjuran dokter meski tanpa keluhan. Identifikasi hambatan kepatuhan (lupa, efek samping, atau stok obat habis).');
        } else if (this.data.minumObatHT === 'ya' && isHTNow) {
            intervensi.push('Evaluasi Regimen Obat: Tekanan darah belum mencapai target (< 140/90 mmHg) meski sudah minum obat secara teratur. Rujuk ke dokter untuk penyesuaian dosis atau kombinasi obat.');
        } else if (hasHistoryHT && this.data.minumObatHT !== 'ya') {
            intervensi.push('Kepatuhan Terapi: Pasien memiliki riwayat hipertensi namun saat ini tidak mengonsumsi obat antihipertensi. Anjurkan pemeriksaan ulang ke dokter untuk memulai/melanjutkan pengobatan rutin.');
        }

        if (hasKomorbid) {
            intervensi.push('Penanganan Komorbid: Kontrol penyakit penyerta (Diabetes, Ginjal, atau Jantung) secara berkala bersama dokter.');
        }

        if (intervensi.length === 0) {
            intervensi.push('Pertahankan gaya hidup sehat saat ini (diet seimbang, aktivitas fisik dan olahraga rutin, tidak merokok). Tidak ada intervensi mendesak yang diperlukan.');
        }

        // --- Kriteria Rujukan: Segera (Darurat) vs Lainnya (Non-Darurat) ---
        // A. Rujukan Segera (Darurat / IGD / FKRTL)
        if (sys >= 180 || dia >= 120) {
            rujukanSegera.push('Krisis Hipertensi (TD ≥ 180/120 mmHg): Segera rujuk ke IGD / FKRTL untuk tata laksana hipertensi emergensi/urgensi.');
        }
        if (isFemale && this.data.kehamilan === 'ya' && (sys >= 160 || dia >= 110)) {
            rujukanSegera.push('Hipertensi Berat pada Kehamilan (TD ≥ 160/110 mmHg): Risiko tinggi preeklampsia berat/eklampsia — rujuk SEGERA ke IGD / dokter Sp.OG.');
        }
        if (hasKomplikasiHT && (sys >= 160 || dia >= 100)) {
            rujukanSegera.push(`Hipertensi Derajat 2 dengan Riwayat Komplikasi Organ Target (${this.data.komplikasiHT.join(', ')}): Waspadai kerusakan organ target akut — evaluasi segera di faskes rujukan.`);
        }
        const cvdHigh = komplikasi.some(k => k.level && k.level.includes('Sangat Tinggi'));
        if (cvdHigh && (sys >= 160 || dia >= 100)) {
            rujukanSegera.push('Risiko Kardiovaskular WHO Sangat Tinggi (≥ 30%) disertai TD ≥ 160/100 mmHg: Perlu penanganan medis segera.');
        }

        // B. Rujukan Lainnya (Non-Darurat / Poliklinik / Spesialis)
        if (isFemale && this.data.kehamilan === 'ya' && (sys >= 140 || dia >= 90) && !(sys >= 160 || dia >= 110)) {
            rujukanLainnya.push('Hipertensi dalam Kehamilan (TD 140–159 / 90–109 mmHg): Rujuk ke dokter / poliklinik kebidanan (Sp.OG) untuk penatalaksanaan antenatal dan pemilihan obat aman kehamilan.');
        }
        if (age > 0 && age < 40 && bpClass.kode === 'ht2') {
            rujukanLainnya.push('Suspek Hipertensi Sekunder (Usia < 40 tahun dengan HT Tahap 2): Rujuk non-darurat ke dokter spesialis penyakit dalam untuk penelusuran penyebab sekunder.');
        }
        if (terapiArr.length > 0 && (isHTNow || bpClass.kode === 'preht')) {
            rujukanLainnya.push(`Suspek Hipertensi Terinduksi Obat/Terapi (${terapiArr.join(', ')}): Rujuk ke dokter untuk evaluasi penyesuaian terapi penyebab kenaikan TD.`);
        }
        if (isFemale && this.data.kontrasepsi === 'hormonal' && isHTNow) {
            rujukanLainnya.push('Hipertensi pada Pengguna Kontrasepsi Hormonal (Pil KB Kombinasi): Rujuk ke dokter/bidan untuk evaluasi penggantian metode kontrasepsi.');
        }
        if (this.data.minumObatHT === 'ya' && this.data.keteraturanObat !== 'tidak_teratur' && isHTNow) {
            rujukanLainnya.push('Hipertensi Belum Terkontrol / Suspek Hipertensi Resisten: TD tetap ≥ 140/90 mmHg meski minum obat teratur — rujuk ke dokter untuk titrasi/kombinasi obat agar target < 140/90 mmHg tercapai dalam 3 bulan.');
        }
        if ((hasKomorbid || hasKomplikasiHT) && (isHTNow || hasHistoryHT)) {
            rujukanLainnya.push('Hipertensi dengan Komorbiditas / Komplikasi Organ Target Kronis: Rujuk terencana ke poliklinik penyakit dalam/jantung/ginjal untuk tata laksana terpadu.');
        }

        // --- Jadwal Follow-Up ---
        if (rujukanSegera.length > 0) {
            followUp.push('SEGERA: Laksanakan rujukan darurat ke IGD / FKRTL sesuai kriteria rujukan segera di bawah.');
            followUp.push('Follow-up dalam 24–48 jam setelah penanganan di fasilitas rujukan.');
        } else if (statusHT === 'Tidak Terkontrol' || isHTNow) {
            followUp.push('Kontrol ulang: 2 minggu setelah intervensi / inisiasi atau penyesuaian obat.');
            followUp.push('Evaluasi bulanan hingga target tekanan darah (< 140/90 mmHg) tercapai dalam waktu 3 bulan.');
        } else if (statusHT === 'Terkontrol') {
            followUp.push('Kontrol rutin: Setiap 3 bulan untuk memantau kestabilan TD (< 140/90 mmHg) dan keteraturan minum obat.');
            followUp.push('Cek laboratorium (gula darah, profil lipid, fungsi ginjal) setiap 6–12 bulan.');
        } else {
            // Bukan Hipertensi
            followUp.push('Skrining ulang: 1 tahun ke depan (atau 6 bulan jika terdapat faktor risiko / pre-hipertensi).');
            followUp.push('Edukasi preventif modifikasi gaya hidup tetap diberikan.');
        }

        return {
            intervensi,
            followUp,
            rujukan: {
                segera: rujukanSegera,
                lainnya: rujukanLainnya
            }
        };
    }

    // ===================== MAIN EVALUATE =====================
    evaluate() {
        const imt = this.calculateIMT();
        const bpClass = this.classifyBP();
        const statusHT = this.determineHTStatus(bpClass);
        const riskScore = this.calculateRiskScore(imt, bpClass);
        const komplikasi = this.assessComplications(bpClass, imt);
        const rekomendasi = this.generateRecommendations(statusHT, bpClass, imt, komplikasi, riskScore);

        return {
            imt,
            klasifikasiTD: bpClass.label,
            statusHT,
            riskScore,
            komplikasi,
            rekomendasi,
            // Mapped komplikasi organ names for DB storage
            komplikasiList: komplikasi.map(k => k.organ)
        };
    }
}
