"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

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

export default function SearchForm({
  initial,
  pageSize,
}: {
  initial: Record<string, string | string[] | undefined>;
  pageSize: number;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);

  const getVal = (key: string): string => {
    const val = initial[key];
    return typeof val === "string" ? val : "";
  };

  const initialSearch = getVal("search") || getVal("q");
  const [searchText, setSearchText] = useState(initialSearch);
  const debouncedSearch = useDebouncedValue(searchText, 400);
  const lastPushedSearchRef = useRef(initialSearch.trim());

  const pushFormFilters = (overrideSearch?: string) => {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    const params = new URLSearchParams();

    for (const [key, value] of formData.entries()) {
      if (key === "search") continue;
      if (value && typeof value === "string" && value.trim() !== "") {
        params.append(key, value.trim());
      }
    }
    const finalSearch = (overrideSearch !== undefined ? overrideSearch : searchText).trim();
    if (finalSearch) {
      params.set("search", finalSearch);
    }
    lastPushedSearchRef.current = finalSearch;
    params.set("limit", String(pageSize));
    params.set("page", "1");

    router.push(`/alumni?${params.toString()}`);
  };

  useEffect(() => {
    const clean = debouncedSearch.trim();
    if (clean === lastPushedSearchRef.current) return;
    pushFormFilters(clean);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    pushFormFilters();
  };

  const handleReset = () => {
    lastPushedSearchRef.current = "";
    setSearchText("");
    router.push(`/alumni?limit=${pageSize}`);
  };

  const mentorChecked = getVal("open_to_mentor") === "true" || getVal("is_mentor") === "true";

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-sm">
      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Search (Name, SRN, or Company)
        </label>
        <input
          type="text"
          name="search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="input-field"
          placeholder="e.g. R22EM075 or Walmart"
        />
      </div>

      <div className="grid grid-cols-2 gap-xs">
        <div>
          <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
            Program
          </label>
          <select name="program" defaultValue={getVal("program")} className="input-field">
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
          <select name="section" defaultValue={getVal("section")} className="input-field">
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
          placeholder="e.g. Ivanti, LTIMindtree"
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
        />
      </div>

      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Mentorship Topic
        </label>
        <select name="topic" defaultValue={getVal("topic")} className="input-field">
          <option value="">Any Topic</option>
          {MENTOR_TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
          Sort Order
        </label>
        <select name="sort" defaultValue={getVal("sort")} className="input-field">
          <option value="">Newest First</option>
          <option value="package_desc">Highest Package First</option>
        </select>
      </div>

      <div style={{ marginTop: "0.25rem" }}>
        <label className="flex items-center gap-xs text-sm font-semibold" style={{ cursor: "pointer", color: "#f8fafc" }}>
          <input
            type="checkbox"
            name="open_to_mentor"
            value="true"
            defaultChecked={mentorChecked}
            style={{ width: "17px", height: "17px", accentColor: "#f97316", cursor: "pointer" }}
          />
          <span>Open to Mentor Only</span>
        </label>
      </div>

      <div className="flex flex-col gap-xs mt-sm">
        <button type="submit" className="btn btn-accent" style={{ width: "100%" }}>
          Apply Filters
        </button>
        <button type="button" onClick={handleReset} className="btn btn-outline" style={{ width: "100%" }}>
          Reset Filters
        </button>
      </div>
    </form>
  );
}
