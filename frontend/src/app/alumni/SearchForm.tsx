"use client";

import { useRouter } from "next/navigation";
import { FormEvent } from "react";

const MENTOR_TOPICS = [
  "AI/ML",
  "Cloud/DevOps",
  "Placements",
  "Data Science",
  "Full-Stack",
  "System Design",
  "Higher Studies",
  "Interview Prep",
];

export default function SearchForm({ initial }: { initial: Record<string, string | string[] | undefined> }) {
  const router = useRouter();

  const getVal = (key: string): string => {
    const val = initial[key];
    return typeof val === "string" ? val : "";
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const params = new URLSearchParams();

    for (const [key, value] of formData.entries()) {
      if (value && typeof value === "string" && value.trim() !== "") {
        params.append(key, value.trim());
      }
    }

    router.push(`/alumni?${params.toString()}`);
  };

  const handleReset = () => {
    router.push("/alumni");
  };

  const mentorChecked = getVal("open_to_mentor") === "true" || getVal("is_mentor") === "true";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-sm">
      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Search (Name, SRN, or Company)
        </label>
        <input
          type="text"
          name="search"
          defaultValue={getVal("search") || getVal("q")}
          className="input-field"
          placeholder="e.g. R22EA001 or Walmart"
          style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
        />
      </div>

      <div className="grid grid-cols-2 gap-xs">
        <div>
          <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
            Program
          </label>
          <select
            name="program"
            defaultValue={getVal("program")}
            className="input-field"
            style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
          >
            <option value="">All Programs</option>
            <option value="AIML">AIML</option>
            <option value="AI&DS">AI&amp;DS</option>
            <option value="CSE">CSE</option>
            <option value="SCIT">SCIT</option>
            <option value="SECE">SECE</option>
            <option value="SME">SME</option>
            <option value="SCE">SCE</option>
            <option value="SMS">SMS</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
            Section
          </label>
          <select
            name="section"
            defaultValue={getVal("section")}
            className="input-field"
            style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
          >
            <option value="">All</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Company
        </label>
        <input
          type="text"
          name="company"
          defaultValue={getVal("company")}
          className="input-field"
          placeholder="e.g. Walmart, Capgemini"
          style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
        />
      </div>

      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Batch Year
        </label>
        <input
          type="number"
          name="year"
          defaultValue={getVal("year")}
          className="input-field"
          placeholder="e.g. 2026"
          style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
        />
      </div>

      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Mentorship Topic
        </label>
        <select
          name="topic"
          defaultValue={getVal("topic")}
          className="input-field"
          style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
        >
          <option value="">Any Topic</option>
          {MENTOR_TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div style={{ marginTop: "0.25rem" }}>
        <label className="flex items-center gap-xs text-sm font-semibold" style={{ cursor: "pointer", color: "#f8fafc" }}>
          <input
            type="checkbox"
            name="open_to_mentor"
            value="true"
            defaultChecked={mentorChecked}
            style={{ width: "17px", height: "17px", accentColor: "#ea580c", cursor: "pointer" }}
          />
          <span>Open to Mentor Only</span>
        </label>
      </div>

      <div className="flex flex-col gap-xs mt-sm">
        <button type="submit" className="btn btn-accent" style={{ width: "100%" }}>
          Apply Filters
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="btn btn-outline"
          style={{ width: "100%", background: "#020617", color: "#cbd5e1", borderColor: "#334155" }}
        >
          Reset Filters
        </button>
      </div>
    </form>
  );
}
