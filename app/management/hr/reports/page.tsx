"use client";

import { useState, useEffect } from "react";
import { Activity, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import toast from "react-hot-toast";
import { type ProfileData } from "./_components/helpers";
import { writeMonthlyAttendanceExcel } from "./_components/excel-export";
import ReportsHeader from "./_components/ReportsHeader";
import ReportsInfoBanner from "./_components/ReportsInfoBanner";
import ReportFilters from "./_components/ReportFilters";
import ReportKpiCards from "./_components/ReportKpiCards";
import ReportTableSection from "./_components/ReportTableSection";

export default function HRReportsPage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isGlobal, setIsGlobal] = useState(false);

  // Tab & Arama State'leri
  const [activeTab, setActiveTab] = useState<"MONTHLY" | "DAILY">("MONTHLY");
  const [selectedMonth, setSelectedMonth] = useState<number>(
    new Date().getMonth(),
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()),
  );

  // Kişi Bazlı 30 Günlük Döküm Filtresi
  const [selectedEmpFilter, setSelectedEmpFilter] = useState<string>("ALL");

  // Veri State'leri
  const [monthlyEmployees, setMonthlyEmployees] = useState<any[]>([]);
  const [dailyData, setDailyData] = useState<any[]>([]);
  const [rawRecordsForExcel, setRawRecordsForExcel] = useState<any[]>([]);
  const [fullHolidayDatesForExcel, setFullHolidayDatesForExcel] = useState<string[]>([]);
  const [isFetching, setIsFetching] = useState(false);

  // KPI (Puantaj Kartları) State'i
  const [kpi, setKpi] = useState({
    totalHours: 0,
    totalLeaves: 0,
    employeeCount: 0,
  });

  // 1. OTOMATİK OTURUM VE ŞUBE TESPİTİ
  useEffect(() => {
    const fetchSession = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Oturum bulunamadı!");

        const { data: prof, error } = await supabase
          .from("profiles")
          .select("id, full_name, branch_id, role, branches(name)")
          .eq("id", user.id)
          .single();

        if (error || !prof) throw new Error("Profil bilgisi alınamadı.");

        const _isGlobal =
          prof.role === "Developer" || prof.role === "Admin";
        if (!_isGlobal && !prof.branch_id) throw new Error("Şube atamanız bulunmuyor.");
        setIsGlobal(_isGlobal);

        // TS Hatasını Çözen Kısım: Supabase veri tipini dizi veya obje olarak güvenli okuma
        const branchData = prof.branches as unknown as
          | { name: string }
          | { name: string }[];
        const branchName = Array.isArray(branchData)
          ? branchData[0]?.name
          : branchData?.name || "Merkez / Tüm Şubeler";

        setProfile({
          id: prof.id,
          full_name: prof.full_name || "Yetkili",
          branch_id: prof.branch_id,
          role: prof.role,
          branch_name: branchName,
        });
      } catch (err: any) {
        toast.error("Yetki doğrulaması başarısız: " + err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchSession();
  }, []);

  // 2. VERİ LİSTELEME MOTORU
  const fetchReportData = async () => {
    if (!profile) return;

    setIsFetching(true);
    setMonthlyEmployees([]);
    setDailyData([]);
    setRawRecordsForExcel([]);
    setFullHolidayDatesForExcel([]);
    setSelectedEmpFilter("ALL"); // Sorgu atılınca filtreyi sıfırla
    setKpi({ totalHours: 0, totalLeaves: 0, employeeCount: 0 });

    try {
      let query = supabase.from("attendance").select(`
        *, 
        employees!attendance_employee_id_fkey ( id, full_name, position_title, employment_date )
      `);

      if (!isGlobal && profile.branch_id) {
        query = query.eq("branch_id", profile.branch_id);
      }

      // MOD 1: AYLIK KİŞİ BAZLI LİSTELEME
      if (activeTab === "MONTHLY") {
        const startDate = new Date(Date.UTC(selectedYear, selectedMonth, 1, -3));
        const endDate = new Date(Date.UTC(selectedYear, selectedMonth + 1, 1, -3));

        query = query
          .gte("check_in_time", startDate.toISOString())
          .lt("check_in_time", endDate.toISOString())
          .order("check_in_time", { ascending: true });

        const { data: records, error } = await query;
        if (error) throw error;

        if (!records || records.length === 0) {
          toast("Bu döneme ait puantaj kaydı bulunamadı.");
          setIsFetching(false);
          return;
        }

        setRawRecordsForExcel(records);

        const { data: holidays, error: holidayError } = await supabase
          .from("wms_public_holidays")
          .select("holiday_date")
          .eq("period", "FULL")
          .gte("holiday_date", `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-01`)
          .lt(
            "holiday_date",
            new Date(Date.UTC(selectedYear, selectedMonth + 1, 1)).toISOString().slice(0, 10),
          );
        if (holidayError) throw holidayError;
        setFullHolidayDatesForExcel((holidays || []).map((holiday) => holiday.holiday_date));

        const empMap: { [key: string]: any } = {};
        let tHours = 0;
        let tLeaves = 0;

        records.forEach((rec) => {
          const empId = rec.employees.id;
          if (!empMap[empId]) {
            empMap[empId] = {
              id: empId,
              name: rec.employees.full_name,
              title: rec.employees.position_title,
              totalHours: 0,
              leaveDays: 0,
              reportDays: 0,
              days: [],
            };
          }

          if (rec.status.startsWith("LEAVE_")) {
            if (rec.status.includes("RAPOR")) empMap[empId].reportDays++;
            else empMap[empId].leaveDays++;
            tLeaves++;
          }

          const workH = rec.working_hours || 0;
          empMap[empId].totalHours += workH;
          tHours += workH;

          empMap[empId].days.push(rec);
        });

        const empList = Object.values(empMap);
        setMonthlyEmployees(empList);
        setKpi({
          totalHours: parseFloat(tHours.toFixed(2)),
          totalLeaves: tLeaves,
          employeeCount: empList.length,
        });

        toast.success(
          `Başarılı: ${empList.length} personel kümülatif olarak listelendi.`,
        );
      }
      // MOD 2: GÜNLÜK TÜM ŞUBE LİSTELEME
      else {
        const [yr, mo, day] = selectedDate.split("-").map(Number);
        const dStart = new Date(Date.UTC(yr, mo - 1, day, -3));
        const dEnd = new Date(Date.UTC(yr, mo - 1, day + 1, -3));

        query = query
          .gte("check_in_time", dStart.toISOString())
          .lt("check_in_time", dEnd.toISOString())
          .order("check_in_time", { ascending: false });

        const { data: records, error } = await query;
        if (error) throw error;

        if (!records || records.length === 0) {
          toast("Seçili güne ait hareket yok.");
        } else {
          setDailyData(records);
          toast.success(
            `Günlük hareketler listelendi (${records.length} Kayıt).`,
          );
        }
      }
    } catch (err: any) {
      toast.error("Sorgu Hatası: " + err.message);
    } finally {
      setIsFetching(false);
    }
  };

  // 3. EXCEL ÇIKTI MOTORU (Her Kişi Ayrı Sheet, IST-DEPO Şartı ve Tablo Kenarlıkları)
  const generateExcelReport = () => {
    if (!profile || rawRecordsForExcel.length === 0) {
      toast.error("İndirilecek veri yok! Lütfen önce listeleme yapın.");
      return;
    }

    try {
      writeMonthlyAttendanceExcel(
        profile,
        rawRecordsForExcel,
        selectedMonth,
        selectedYear,
        fullHolidayDatesForExcel,
      );
      toast.success("Excel formu başarıyla indirildi.");
    } catch (err: any) {
      toast.error("Excel Hatası: " + err.message);
    }
  };

  const handleSelectMonthlyTab = () => {
    setActiveTab("MONTHLY");
    setMonthlyEmployees([]);
    setRawRecordsForExcel([]);
    setKpi({
      totalHours: 0,
      totalLeaves: 0,
      employeeCount: 0,
    });
    setSelectedEmpFilter("ALL");
  };

  const handleSelectDailyTab = () => {
    setActiveTab("DAILY");
    setDailyData([]);
  };

  if (loading) {
    return (
      <div className="w-full min-h-[400px] flex flex-col items-center justify-center bg-white">
        <Activity className="w-8 h-8 text-[#dc3545] animate-pulse mb-3" />
        <span className="text-sm font-bold tracking-widest uppercase">
          Veriler Yükleniyor...
        </span>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-slate-50 text-slate-800 font-['Quicksand']">
      {/* HEADER */}
      <ReportsHeader isGlobal={isGlobal} profile={profile} />

      <div className="w-full max-w-[1600px] mx-auto p-3 sm:p-5 flex flex-col gap-4">
        {/* KOMPAKT BİLGİ BANNER */}
        <ReportsInfoBanner />

        {/* BİRLEŞİK FİLTRE MERKEZİ */}
        <ReportFilters
          activeTab={activeTab}
          onSelectMonthlyTab={handleSelectMonthlyTab}
          onSelectDailyTab={handleSelectDailyTab}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          selectedEmpFilter={selectedEmpFilter}
          setSelectedEmpFilter={setSelectedEmpFilter}
          monthlyEmployees={monthlyEmployees}
          isFetching={isFetching}
          onFetchReport={fetchReportData}
          onDownloadExcel={generateExcelReport}
        />

        {/* KPI KARTLARI */}
        {activeTab === "MONTHLY" && monthlyEmployees.length > 0 && (
          <ReportKpiCards kpi={kpi} />
        )}

        {/* RAPOR TABLO ALANI */}
        <ReportTableSection
          activeTab={activeTab}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          selectedDate={selectedDate}
          selectedEmpFilter={selectedEmpFilter}
          setSelectedEmpFilter={setSelectedEmpFilter}
          monthlyEmployees={monthlyEmployees}
          dailyData={dailyData}
        />

        {/* FOOTER */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 px-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Peeraj Brands / HR Raporlama Merkezi
            </span>
          </div>

          <span className="text-[10px] font-semibold text-slate-400">
            Puantaj ve Personel Hareket Kayıtları
          </span>
        </div>
      </div>
    </div>
  );
}
