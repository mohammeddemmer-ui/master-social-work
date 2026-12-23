import React, { useState, useEffect } from "react";
import Auth from "./Auth";
import { supabase } from "./supabase";
import "./App.css";

// إعدادات الأدمين وسؤال التحقق للطلبة
const ADMIN_EMAIL = "mohammed.demmer@uit.ac.ma";
const COORDINATOR_NAME = "الطيب العيادي";

export default function App() {
  const [session, setSession] = useState(null);
  const [showAdminLogin, setShowAdminLogin] = useState(false);

  // حالة دخول الطالب عبر الاستمارة
  const [studentVerified, setStudentVerified] = useState(
    localStorage.getItem("student_verified") === "true"
  );
  const [answer, setAnswer] = useState("");
  const [studentError, setStudentError] = useState("");

  // حالات الدروس
  const [lessons, setLessons] = useState([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // هل المستخدم الحالي هو الأدمين؟
  const isAdmin = session?.user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  // 1. متابعة حالة تسجيل الدخول للأدمين
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) setShowAdminLogin(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) setShowAdminLogin(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. جلب الدروس عند تحقق الطالب أو دخول الأدمين
  useEffect(() => {
    if (isAdmin || studentVerified) {
      fetchLessons();
    }
  }, [isAdmin, studentVerified]);

  const fetchLessons = async () => {
    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      console.error("خطأ في جلب الدروس:", error.message);
    } else {
      setLessons(data || []);
    }
  };

  // التحقق من إجابة الطالب (اسم المنسق)
  const handleStudentVerify = (e) => {
    e.preventDefault();
    // توحيد المسافات لتفادي خطأ المسافة الزائدة
    const cleanedAnswer = answer.trim().replace(/\s+/g, " ");
    const cleanedTarget = COORDINATOR_NAME.trim().replace(/\s+/g, " ");

    if (cleanedAnswer === cleanedTarget) {
      setStudentVerified(true);
      localStorage.setItem("student_verified", "true");
      setStudentError("");
    } else {
      setStudentError("الاسم غير صحيح، يرجى المحاولة مرة أخرى.");
    }
  };

  const handleStudentExit = () => {
    setStudentVerified(false);
    localStorage.removeItem("student_verified");
    setAnswer("");
  };

  // بدء التعديل وتعبئة النموذج (للأدمين فقط)
  const startEdit = (lesson) => {
    setEditingId(lesson.id);
    setTitle(lesson.title || "");
    setSubject(lesson.subject || "");
    setDescription(lesson.description || "");
    setFile(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setTitle("");
    setSubject("");
    setDescription("");
    setFile(null);
  };

  // إضافة أو تعديل درس (للأدمين فقط)
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title.trim() || (!editingId && !file)) {
      alert("يرجى إدخال عنوان الدرس واختيار الملف");
      return;
    }

    setLoading(true);

    try {
      let fileUrl = null;

      if (file) {
        const fileExt = file.name.split(".").pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("lessons_files")
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("lessons_files")
          .getPublicUrl(fileName);

        fileUrl = urlData.publicUrl;
      }

      if (editingId) {
        const updateData = {
          title: title.trim(),
          subject: subject.trim(),
          description: description.trim(),
        };
        if (fileUrl) updateData.file_url = fileUrl;

        const { data: updatedData, error: updateError } = await supabase
          .from("lessons")
          .update(updateData)
          .eq("id", editingId)
          .select();

        if (updateError) throw updateError;

        if (updatedData && updatedData.length > 0) {
          setLessons(
            lessons.map((l) => (l.id === editingId ? updatedData[0] : l))
          );
        }

        alert("تم تعديل الدرس بنجاح!");
      } else {
        const { data: insertedData, error: insertError } = await supabase
          .from("lessons")
          .insert([
            {
              title: title.trim(),
              subject: subject.trim(),
              description: description.trim(),
              file_url: fileUrl,
            },
          ])
          .select();

        if (insertError) throw insertError;

        if (insertedData && insertedData.length > 0) {
          setLessons([insertedData[0], ...lessons]);
        }

        alert("تم إضافة الدرس وحفظه بنجاح!");
      }

      cancelEdit();
      e.target.reset();
    } catch (error) {
      console.error("حدث خطأ:", error.message);
      alert(`خطأ أثناء الحفظ: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // حذف درس (للأدمين فقط)
  const deleteLesson = async (id) => {
    const confirmDelete = window.confirm("هل أنت متأكد من حذف هذا الدرس؟");
    if (!confirmDelete) return;

    const { error } = await supabase.from("lessons").delete().eq("id", id);

    if (error) {
      alert(`خطأ أثناء الحذف: ${error.message}`);
    } else {
      setLessons(lessons.filter((lesson) => lesson.id !== id));
      if (editingId === id) cancelEdit();
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setShowAdminLogin(false);
  };

  // 1) إذا طلب الأدمين تسجيل الدخول
  if (showAdminLogin && !session) {
    return (
      <div style={{ maxWidth: "450px", margin: "40px auto", padding: "20px", direction: "rtl" }}>
        <button
          onClick={() => setShowAdminLogin(false)}
          style={{ marginBottom: "15px", padding: "6px 12px", cursor: "pointer" }}
        >
          ← العودة لصفحة الطلبة
        </button>
        <Auth />
      </div>
    );
  }

  // 2) إذا لم يكن أدمين ولم يملأ الطالب الاستمارة بعد
  if (!isAdmin && !studentVerified) {
    return (
      <div
        style={{
          maxWidth: "450px",
          margin: "60px auto",
          padding: "25px",
          border: "1px solid #ddd",
          borderRadius: "8px",
          direction: "rtl",
          textAlign: "center",
        }}
      >
        <h2>بوابة دروس الماستر</h2>
        <p style={{ color: "#555", marginBottom: "20px" }}>
          للدخول إلى الدروس وتحميل الملفات، يرجى الإجابة عن السؤال التالي:
        </p>

        <form onSubmit={handleStudentVerify}>
          <label style={{ display: "block", fontWeight: "bold", marginBottom: "8px" }}>
            من هو الأستاذ المنسق للماستر؟
          </label>
          <input
            type="text"
            placeholder="اكتب الاسم الكامل هنا..."
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            required
            style={{ width: "100%", padding: "10px", marginBottom: "12px", boxSizing: "border-box" }}
          />
          {studentError && (
            <p style={{ color: "red", marginBottom: "12px" }}>{studentError}</p>
          )}
          <button
            type="submit"
            style={{ width: "100%", padding: "10px", cursor: "pointer", fontSize: "16px" }}
          >
            دخول
          </button>
        </form>

        <div style={{ marginTop: "25px", borderTop: "1px solid #eee", paddingTop: "15px" }}>
          <button
            onClick={() => setShowAdminLogin(true)}
            style={{
              background: "none",
              border: "none",
              color: "#0066cc",
              textDecoration: "underline",
              cursor: "pointer",
            }}
          >
            دخول الأدمين (المسؤول)
          </button>
        </div>
      </div>
    );
  }

  // تصفية الدروس حسب البحث
  const filteredLessons = lessons.filter(
    (lesson) =>
      lesson.title?.toLowerCase().includes(search.toLowerCase()) ||
      lesson.subject?.toLowerCase().includes(search.toLowerCase())
  );

  // 3) واجهة الدروس (مع صلاحيات الإضافة/التعديل/الحذف للأدمين فقط)
  return (
    <div style={{ maxWidth: "800px", margin: "auto", padding: "20px", direction: "rtl" }}>
      {/* الشريط العلوي */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
          paddingBottom: "10px",
          borderBottom: "1px solid #ccc",
        }}
      >
        <span>
          {isAdmin ? `مرحباً أدمين: ${session.user.email}` : "مرحباً بك في فضاء الطلبة (قراءة وتحميل فقط)"}
        </span>
        <div>
          {isAdmin ? (
            <button onClick={handleLogout} style={{ padding: "6px 12px", cursor: "pointer" }}>
              تسجيل الخروج
            </button>
          ) : (
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                onClick={() => setShowAdminLogin(true)}
                style={{ padding: "6px 12px", cursor: "pointer" }}
              >
                دخول الأدمين
              </button>
              <button
                onClick={handleStudentExit}
                style={{ padding: "6px 12px", cursor: "pointer" }}
              >
                خروج
              </button>
            </div>
          )}
        </div>
      </div>

      {/* نموذج الإضافة والتعديل: يظهر للأدمين فقط */}
      {isAdmin && (
        <>
          <h2>{editingId ? "تعديل الدرس" : "إضافة درس جديد"}</h2>
          <form onSubmit={handleSubmit} style={{ marginBottom: "30px" }}>
            <div style={{ marginBottom: "10px" }}>
              <input
                type="text"
                placeholder="عنوان الدرس"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <input
                type="text"
                placeholder="المادة (Subject)"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <textarea
                placeholder="وصف الدرس (اختياري)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ width: "100%", padding: "8px", boxSizing: "border-box" }}
              />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <input
                type="file"
                onChange={(e) => setFile(e.target.files[0])}
                required={!editingId}
              />
              {editingId && (
                <small style={{ display: "block", color: "#666", marginTop: "4px" }}>
                  (اختياري: ارفع ملفاً جديداً فقط إذا كنت تريد استبدال الملف الحالي)
                </small>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              style={{ padding: "10px 20px", cursor: "pointer" }}
            >
              {loading ? "جاري الحفظ..." : editingId ? "حفظ التعديل" : "إضافة الدرس"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                style={{ padding: "10px 20px", marginRight: "10px", cursor: "pointer" }}
              >
                إلغاء
              </button>
            )}
          </form>
        </>
      )}

      {/* قائمة الدروس: تظهر للطلبة وللأدمين */}
      <h2>قائمة الدروس ({filteredLessons.length})</h2>
      <input
        type="text"
        placeholder="ابحث بالعنوان أو المادة..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: "100%", padding: "8px", marginBottom: "15px", boxSizing: "border-box" }}
      />

      {filteredLessons.length === 0 ? (
        <p>لا توجد دروس مضافة حتى الآن.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {filteredLessons.map((lesson) => (
            <li
              key={lesson.id}
              style={{
                border: "1px solid #ddd",
                padding: "12px",
                marginBottom: "10px",
                borderRadius: "6px",
              }}
            >
              <h3 style={{ margin: "0 0 5px 0" }}>{lesson.title}</h3>
              {lesson.subject && (
                <p style={{ margin: "0 0 5px 0" }}>
                  <strong>المادة:</strong> {lesson.subject}
                </p>
              )}
              {lesson.description && (
                <p style={{ margin: "0 0 8px 0" }}>{lesson.description}</p>
              )}
              <div style={{ display: "flex", gap: "10px", alignItems: "center", marginTop: "8px" }}>
                {lesson.file_url && (
                  <a href={lesson.file_url} target="_blank" rel="noopener noreferrer">
                    عرض / تحميل الملف
                  </a>
                )}

                {/* أزرار التعديل والحذف تظهر للأدمين فقط */}
                {isAdmin && (
                  <>
                    <button
                      onClick={() => startEdit(lesson)}
                      style={{ padding: "4px 10px", cursor: "pointer" }}
                    >
                      تعديل
                    </button>
                    <button
                      onClick={() => deleteLesson(lesson.id)}
                      style={{
                        padding: "4px 10px",
                        backgroundColor: "#e74c3c",
                        color: "#fff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                      }}
                    >
                      حذف
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}