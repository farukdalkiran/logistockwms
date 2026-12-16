"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { submitLeaveRequest, cancelLeaveRequestServer } from "@/app/actions/leave-requests";
import { getPublicHolidays } from "@/app/actions/public-holidays";
import type { PublicHoliday } from "@/lib/attendance/day-coverage";
import { useRouter } from "next/navigation";
import { useWms } from "@/components/providers/WmsSessionProvider";
import type { EmployeeData, FeedbackData } from "./leave-request/types";
import CancelLeaveModal from "./leave-request/CancelLeaveModal";
import PanelHeader from "./leave-request/PanelHeader";
import LoginStep from "./leave-request/LoginStep";
import DashboardStep from "./leave-request/DashboardStep";
import RequestFormStep from "./leave-request/RequestFormStep";

export default function LeaveRequestPanel() {
  const router = useRouter();
  const { managerBranchId, isGlobal } = useWms();
  
  const [step, setStep] = useState<"LOGIN" | "DASHBOARD" | "REQUEST_FORM">("LOGIN");
  const [terminalId, setTerminalId] = useState("");
  const [loading, setLoading] = useState(false);
  const [employee, setEmployee] = useState<EmployeeData | null>(null);
  const [feedback, setFeedback] = useState<FeedbackData | null>(null);
  
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);

  const [leaveCategory, setLeaveCategory] = useState<"YILLIK" | "SAGLIK" | "MAZERET" | "UCRETSIZ" | "DIGER" | "">("");
  const [leaveType, setLeaveType] = useState("");
  const [customType, setCustomType] = useState("");
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDayPeriod,setHalfDayPeriod]=useState<"MORNING"|"AFTERNOON">("MORNING");
  const [reason, setReason] = useState("");

  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [publicHolidays,setPublicHolidays] = useState<PublicHoliday[]>([]);
  const [holidayWarning,setHolidayWarning]=useState("");
  
  const [cancelModal, setCancelModal] = useState<any>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const isManager = employee ? ["yönetici", "müdür", "şef", "admin", "developer", "uzman", "lider"].some(k => employee.position_title?.toLowerCase().includes(k)) : false;
  const willAutoApprove = leaveType === 'SAGLIK_RAPORU' || isManager;

  const deductableLeaves = ['YILLIK_IZIN']; 

  useEffect(() => {
    if (step === "LOGIN") {
      inputRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (employee && step === "DASHBOARD") {
      fetchData(employee.id, currentMonthDate);
    }
  }, [currentMonthDate, employee, step]);

  // One month-scoped public-holiday lookup only while the leave form is open.
  // No continuous polling; calendar month navigation fetches just that month.
  useEffect(() => {
    if (step !== "REQUEST_FORM" || !employee) return;
    let alive = true;
    const year=currentMonthDate.getFullYear(),month=currentMonthDate.getMonth();
    const start=`${year}-${String(month+1).padStart(2,"0")}-01`;
    const last=new Date(year,month+1,0).getDate();
    const end=`${year}-${String(month+1).padStart(2,"0")}-${String(last).padStart(2,"0")}`;
    setPublicHolidays([]);
    void getPublicHolidays(start,end).then(result=>{
      if(!alive)return;
      if(result.success) {setPublicHolidays(result.data);setHolidayWarning("");}
      else setHolidayWarning("Resmî tatil bilgileri alınamadı; seçimi kaydetmeden önce kontrol ediniz.");
    });
    return ()=>{alive=false;};
  },[step,employee?.id,currentMonthDate]);

  const fetchData = async (empId: string, targetMonth?: Date) => {
    const { data: leaves } = await supabase
      .from("leave_requests")
      .select("*")
      .eq("employee_id", empId)
      .order("created_at", { ascending: false })
      .limit(6);
    
    setLeaveRequests(leaves || []);

    if (targetMonth) {
      const startOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1).toISOString();
      const endOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0, 23, 59, 59).toISOString();

      const { data: logsData } = await supabase
        .from("attendance")
        .select("id, check_in_time, check_out_time, status, working_hours")
        .eq("employee_id", empId)
        .gte("check_in_time", startOfMonth)
        .lte("check_in_time", endOfMonth)
        .order("check_in_time", { ascending: false });

      setRecentLogs(logsData || []);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (terminalId.length !== 5) {
      setFeedback({ type: "error", msg: "GEÇERSİZ ID (5 HANELİ OLMALI)" });
      setTerminalId("");
      inputRef.current?.focus();
      return;
    }
    
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setLoading(true);
    setFeedback(null);

    try {
      if (!isGlobal && !managerBranchId) {
         throw new Error("KİMLİK DOĞRULAMA HATASI: Şube kimliğiniz okunamadı. Sayfayı yenileyin.");
      }

      let query = supabase
        .from("employees")
        .select("id, full_name, branch_id, leave_balance, position_title, employment_date")
        .eq("id", terminalId)
        .eq("is_active", true);

      if (!isGlobal) {
        query = query.eq("branch_id", managerBranchId);
      }

      const { data: empData, error } = await query.single();

      if (error || !empData) {
        throw new Error(
          isGlobal 
            ? "SİSTEMDE BÖYLE BİR PERSONEL BULUNAMADI." 
            : "ERİŞİM ENGELLENDİ: PERSONEL ŞUBENİZE KAYITLI DEĞİL!"
        );
      }

      if (!isGlobal && empData.branch_id !== managerBranchId) {
         throw new Error("GÜVENLİK İHLALİ: ÇAPRAZ ŞUBE ERİŞİMİ YASAKTIR!");
      }

      setEmployee(empData);
      setCurrentMonthDate(new Date());
      await fetchData(empData.id, new Date());
      setStep("DASHBOARD");
    } catch (err: any) {
      setFeedback({ type: "error", msg: err.message });
      setTerminalId("");
      inputRef.current?.focus();
      timeoutRef.current = setTimeout(() => setFeedback(null), 3500);
    } finally {
      setLoading(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelModal || !employee) return;
    setLoading(true);
    try {
      const result = await cancelLeaveRequestServer(
        cancelModal.id,
        employee.id,
        cancelModal.leave_type,
        cancelModal.requested_days,
        cancelModal.selected_dates,
        cancelModal.status
      );

      if (!result.success) {
        throw new Error(result.message);
      }

      if (cancelModal.status === 'APPROVED' && deductableLeaves.includes(cancelModal.leave_type)) {
         setEmployee({ ...employee, leave_balance: employee.leave_balance + cancelModal.requested_days });
      }

      await fetchData(employee.id, currentMonthDate);
      
    } catch (err: any) {
      alert("İPTAL İŞLEMİ BAŞARISIZ: " + err.message);
    } finally {
      setCancelModal(null);
      setLoading(false);
    }
  };

  const handlePrevMonth = () => setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() - 1, 1));
  const handleNextMonth = () => setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 1));

  const toggleDateSelection = (dateString: string) => {
    setSelectedDates(prev => 
      prev.includes(dateString) 
        ? prev.filter(d => d !== dateString) 
        : [...prev, dateString]              
    );
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;
    
    if (leaveType === "") {
        alert("Lütfen kategorilerden bir izin tipi seçiniz.");
        return;
    }

    if (selectedDates.length === 0) {
      alert("Lütfen takvimden en az bir gün seçiniz.");
      return;
    }

    const dateConflicts=publicHolidays.filter(h=>selectedDates.includes(h.holiday_date)
      && leaveType==="YILLIK_IZIN" && (h.period==="FULL" || !isHalfDay || h.period===halfDayPeriod));
    if(dateConflicts.length){
      alert(`Tatil dönemiyle çakışan yıllık izin: ${dateConflicts.map(h=>h.holiday_date).join(", ")}. Tatil olmayan diğer yarım günü seçiniz.`);
      return;
    }

    const requestedDays = isHalfDay ? selectedDates.length * 0.5 : selectedDates.length;
    
    // UI Katmanında -14 Kontrolü (Backend'de de aynısı olmalı)
    if (deductableLeaves.includes(leaveType)) {
      const remainingBalanceAfterRequest = employee.leave_balance - requestedDays;
      if (remainingBalanceAfterRequest < -14) {
        alert(`WMS KURAL İHLALİ:\nMevcut Yıllık İzin Bakiyeniz: ${employee.leave_balance} Gün\nİstenen: ${requestedDays} Gün\n\nBu talep bakiyenizi -14'ün altına (${remainingBalanceAfterRequest} Gün) düşüreceği için SİSTEM TARAFINDAN REDDEDİLMİŞTİR.`);
        return;
      }
    }

    setLoading(true);

    const result = await submitLeaveRequest({
      employee_id: employee.id,
      branch_id: employee.branch_id,
      leave_type: leaveType,
      custom_leave_type: customType,
      selected_dates: selectedDates,
      is_half_day: isHalfDay,
      half_day_period: isHalfDay?halfDayPeriod:null,
      reason: reason,
    });

    if (result.success) {
      const { data } = await supabase.from("employees").select("leave_balance").eq("id", employee.id).single();
      if (data) setEmployee({ ...employee, leave_balance: data.leave_balance });
      
      await fetchData(employee.id, currentMonthDate);
      setStep("DASHBOARD");
      
      setLeaveCategory(""); setLeaveType(""); setSelectedDates([]); setReason(""); setIsHalfDay(false); setHalfDayPeriod("MORNING"); setCustomType("");
      router.refresh();
    } else {
      alert(`HATA: ${result.message}`); // Sunucudan dönen ret mesajı burada basılır
    }
    setLoading(false);
  };

  const handleCategorySelect = (cat: "YILLIK" | "SAGLIK" | "MAZERET" | "UCRETSIZ" | "DIGER", typeVal: string) => {
      setLeaveCategory(cat);
      setLeaveType(typeVal);
      if(cat !== "DIGER") setCustomType("");
  };

  // --- WMS İSTATİSTİK HESAPLAMA MOTORU ---
  const leaveStats = useMemo(() => {
    if (!employee || !employee.employment_date) {
       return { seniority: 0, totalEarned: 0, totalUsed: 0, usagePercentage: 0 };
    }

    const empDate = new Date(employee.employment_date);
    const now = new Date();
    
    let yearsDiff = now.getFullYear() - empDate.getFullYear();
    if (now.getMonth() < empDate.getMonth() || (now.getMonth() === empDate.getMonth() && now.getDate() < empDate.getDate())) {
      yearsDiff--;
    }
    
    let totalEarned = 0;
    for (let i = 1; i <= yearsDiff; i++) {
      totalEarned += (i >= 6 ? 20 : 14);
    }

    const totalUsed = totalEarned - employee.leave_balance;
    const usagePercentage = totalEarned > 0 ? Math.min(100, Math.round((totalUsed / totalEarned) * 100)) : 0;

    return { seniority: yearsDiff, totalEarned, totalUsed, usagePercentage };
  }, [employee]);

  return (
    <div className="w-full flex flex-col bg-slate-100 border-2 border-slate-300 select-none relative rounded-none shadow-xl">
      
      {cancelModal && (
        <CancelLeaveModal loading={loading} setCancelModal={setCancelModal} confirmCancel={confirmCancel} />
      )}

      {/* HEADER */}
      <PanelHeader isGlobal={isGlobal} employee={employee} step={step} setStep={setStep} setEmployee={setEmployee} setTerminalId={setTerminalId} />

      {step === "LOGIN" && (
        <LoginStep
          handleLogin={handleLogin}
          inputRef={inputRef}
          terminalId={terminalId}
          setTerminalId={setTerminalId}
          feedback={feedback}
          setFeedback={setFeedback}
          loading={loading}
        />
      )}

      {step === "DASHBOARD" && employee && (
        <DashboardStep
          employee={employee}
          leaveStats={leaveStats}
          leaveRequests={leaveRequests}
          recentLogs={recentLogs}
          currentMonthDate={currentMonthDate}
          setStep={setStep}
          setCancelModal={setCancelModal}
          handlePrevMonth={handlePrevMonth}
          handleNextMonth={handleNextMonth}
        />
      )}

      {/* REQUEST FORM - GENİŞ & KATEGORİK TASARIM */}
      {step === "REQUEST_FORM" && employee && (
        <RequestFormStep
          employee={employee}
          setStep={setStep}
          submitRequest={submitRequest}
          willAutoApprove={willAutoApprove}
          isManager={isManager}
          leaveCategory={leaveCategory}
          handleCategorySelect={handleCategorySelect}
          leaveType={leaveType}
          setLeaveType={setLeaveType}
          customType={customType}
          setCustomType={setCustomType}
          isHalfDay={isHalfDay}
          setIsHalfDay={setIsHalfDay}
          halfDayPeriod={halfDayPeriod}
          setHalfDayPeriod={setHalfDayPeriod}
          reason={reason}
          setReason={setReason}
          currentMonthDate={currentMonthDate}
          handlePrevMonth={handlePrevMonth}
          handleNextMonth={handleNextMonth}
          selectedDates={selectedDates}
          toggleDateSelection={toggleDateSelection}
          publicHolidays={publicHolidays}
          holidayWarning={holidayWarning}
          loading={loading}
        />
      )}

    </div>
  );
}
