import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Check, ChevronDown, MapPin, Search } from "lucide-react";
import { matchProvinces, provinceName } from "./domain";

// Editable combobox (WAI-ARIA pattern): type to filter without diacritics,
// arrows to move, Enter to choose, Escape to close.
export function ProvincePicker({
  provinces,
  value,
  onChange,
}: {
  provinces: string[];
  value: string;
  onChange: (province: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const matches = matchProvinces(provinces, text);

  function show() {
    if (open) return;
    setText("");
    setActive(Math.max(0, provinces.indexOf(value)));
    setOpen(true);
    requestAnimationFrame(() => reveal(provinces.indexOf(value)));
  }
  function hide() {
    setOpen(false);
    setText("");
  }
  function choose(province: string) {
    onChange(province);
    hide();
    input.current?.blur();
  }
  function reveal(index: number) {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") hide();
    if (event.key === "Enter" && open && matches[active]) {
      event.preventDefault();
      choose(matches[active]);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      if (!matches.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = (active + step + matches.length) % matches.length;
      setActive(next);
      reveal(next);
    }
  }
  return (
    <div
      className={"picker" + (open ? " is-open" : "")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) hide();
      }}
    >
      {open ? (
        <Search className="picker-lead" size={18} aria-hidden="true" />
      ) : (
        <MapPin className="picker-lead" size={18} aria-hidden="true" />
      )}
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Tỉnh / thành phố"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches[active] ? `${id}-${active}` : undefined
        }
        autoComplete="off"
        spellCheck={false}
        placeholder={provinceName(value)}
        value={open ? text : provinceName(value)}
        onFocus={show}
        onClick={show}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      <ChevronDown className="picker-chevron" size={18} aria-hidden="true" />
      <div className="picker-pop" hidden={!open}>
        <ul
          id={id + "-list"}
          ref={list}
          role="listbox"
          aria-label="Danh sách tỉnh"
        >
          {matches.map((province, index) => (
            <li
              key={province}
              id={`${id}-${index}`}
              role="option"
              aria-selected={province === value}
              className={index === active ? "is-active" : undefined}
              onPointerMove={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(province)}
            >
              {provinceName(province)}
              {province === value && <Check size={16} aria-hidden="true" />}
            </li>
          ))}
        </ul>
        {!matches.length && (
          <p>
            Không có tỉnh nào khớp “{text}”. Dữ liệu gồm {provinces.length} tỉnh
            miền Bắc.
          </p>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {open && text ? `${matches.length} tỉnh phù hợp` : ""}
      </span>
    </div>
  );
}
