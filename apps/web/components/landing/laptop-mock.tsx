import { Bell, Plus, Search, Upload } from 'lucide-react';

const statCards = [
  {
    label: 'Unallocated Balance',
    value: '₦850,000',
    meta: 'Direct deposit via Access Bank PLC · Confirm',
    accent: 'text-brand-700',
  },
  {
    label: 'Split Allocation',
    value: '₦612,500',
    meta: 'Allocation Rate · 72% of Salary',
    accent: 'text-[#1f7a45]',
  },
  {
    label: 'Total in Vaults',
    value: '₦1,610,000',
    meta: 'Active Vaults · 4 Target Pockets',
    accent: 'text-[#475467]',
  },
  {
    label: 'Next Split Run',
    value: 'Nov 25, 2026',
    meta: 'Fund Status · Unavailable',
    accent: 'text-[#b42318]',
  },
];

const bars = [38, 52, 44, 66, 58, 80, 70, 92, 76, 64, 84, 96];

/**
 * Decorative CSS/SVG mock of the PaySplit dashboard shown on the laptop in the
 * Web App landing frame. No real data — purely a product preview illustration.
 */
export function LaptopMock() {
  return (
    <div
      className="relative w-full select-none"
      role="img"
      aria-label="Preview of the PaySplit dashboard showing a confirmed salary of ₦850,000 split across vaults and beneficiaries."
    >
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(51,167,245,0.42)_0%,rgba(51,167,245,0.14)_46%,transparent_72%)] blur-2xl"
        aria-hidden
      />

      <div className="relative mx-auto w-full max-w-[780px] [perspective:1800px]">
        <div className="origin-center [transform:rotate(-4deg)_rotateY(-12deg)_rotateX(3deg)]">
          {/* Screen */}
          <div className="relative mx-auto w-[92%] rounded-t-[18px] border border-white/15 bg-[#0a0c0f] p-[6px] pb-[10px] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.85)]">
            <div
              className="absolute left-1/2 top-[6px] z-10 h-[6px] w-[54px] -translate-x-1/2 rounded-b-[6px] bg-[#0a0c0f]"
              aria-hidden
            />
            <div className="overflow-hidden rounded-[12px] bg-[#FBFDFF] text-ink-950">
              {/* App top nav */}
              <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E4] bg-white px-3 py-1.5">
                <div className="flex items-center gap-1.5">
                  <svg
                    viewBox="0 0 30 30"
                    className="h-3.5 w-3.5 text-brand-500"
                    fill="currentColor"
                    aria-hidden
                  >
                    <path d="M21.275 3.6C20.675 3 19.475 2.5 18.625 2.5H11.375C10.525 2.5 9.325 3 8.725 3.6L3.6 8.725C3 9.325 2.5 10.525 2.5 11.375V18.625C2.5 19.475 3 20.675 3.6 21.275L5.5125 23.1875L23.1875 5.5125L21.275 3.6Z" />
                    <path d="M26.4 8.725L24.5125 6.8375L6.8375 24.5125L8.725 26.4C9.325 27 10.525 27.5 11.375 27.5H18.625C19.475 27.5 20.675 27 21.275 26.4L26.4 21.275C27 20.675 27.5 19.475 27.5 18.625V11.375C27.5 10.525 27 9.325 26.4 8.725Z" />
                  </svg>
                  <span className="text-[7px] font-semibold leading-none">Paysplit</span>
                </div>
                <div className="flex items-center gap-2.5 text-[6.5px] leading-none text-ink-600">
                  <span className="border-b-2 border-brand-500 pb-1 font-semibold text-ink-950">
                    Dashboard
                  </span>
                  <span className="pb-1">Transactions</span>
                  <span className="pb-1">My Vaults</span>
                  <span className="pb-1">Split Rules</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="grid h-4 w-4 place-items-center rounded border border-line">
                    <Search className="h-2 w-2" aria-hidden />
                  </span>
                  <span className="grid h-4 w-4 place-items-center rounded border border-line">
                    <Bell className="h-2 w-2" aria-hidden />
                  </span>
                  <span className="flex items-center gap-1 rounded border border-line px-1 py-0.5">
                    <span className="grid h-2.5 w-2.5 place-items-center rounded-full bg-brand-100 text-[4px] font-bold text-brand-700">
                      P
                    </span>
                    <span className="text-[6px] leading-none">Paul</span>
                  </span>
                </div>
              </div>

              {/* Dark greeting band */}
              <div className="relative overflow-hidden bg-[#0c1216] px-3 pb-3 pt-2.5 text-white">
                <div
                  className="absolute inset-0 bg-[radial-gradient(60%_120%_at_18%_0%,rgba(51,167,245,0.3),transparent_65%)]"
                  aria-hidden
                />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium leading-tight">Good Afternoon, Paul!</p>
                    <p className="mt-0.5 text-[5.5px] text-white/60">
                      Saturday, December 25th, 2025
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-white/20 px-1.5 py-1 text-[5.5px] leading-none">
                      <Upload className="h-1.5 w-1.5" aria-hidden /> Export
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-[4px] bg-brand-700 px-1.5 py-1 text-[5.5px] font-medium leading-none text-white">
                      <Plus className="h-1.5 w-1.5" aria-hidden /> Create Wallet
                    </span>
                  </div>
                </div>
                <div className="relative mt-2 w-[46%] rounded-[6px] border border-white/10 bg-white/[0.06] p-2">
                  <div className="flex items-center justify-between text-[5px] text-white/70">
                    <span className="inline-flex items-center gap-1">
                      <Bell className="h-1.5 w-1.5" aria-hidden /> Notification
                    </span>
                    <span className="text-brand-300">View ›</span>
                  </div>
                  <p className="mt-1 text-[5.5px] leading-[1.5] text-white/70">
                    Your salary has been received and split across your vaults and beneficiaries.
                  </p>
                </div>
              </div>

              {/* Stat cards */}
              <div className="grid grid-cols-4 gap-1.5 bg-white px-2.5 pb-2 pt-2">
                {statCards.map((card) => (
                  <div
                    key={card.label}
                    className="rounded-[5px] border border-[#E4E4E4] bg-white p-1.5"
                  >
                    <p className="text-[5px] font-medium leading-none text-[#475467]">
                      {card.label}
                    </p>
                    <p className="mt-1 text-[9px] font-semibold leading-none tabular-nums text-ink-950">
                      {card.value}
                    </p>
                    <p className={`mt-1 truncate text-[4.5px] leading-none ${card.accent}`}>
                      {card.meta}
                    </p>
                  </div>
                ))}
              </div>

              {/* Charts row */}
              <div className="grid grid-cols-[1.55fr_1fr] gap-1.5 bg-[#FBFDFF] px-2.5 pb-3">
                <div className="rounded-[6px] border border-[#E4E4E4] bg-white p-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-[5.5px] font-medium text-[#475467]">
                        Salary Allocation &amp; Split Cash Flow
                      </p>
                      <p className="mt-1 text-[10px] font-semibold leading-none tabular-nums">
                        ₦850,000
                      </p>
                    </div>
                    <span className="rounded border border-[#E4E4E4] px-1.5 py-0.5 text-[4.5px] text-[#475467]">
                      Dec 01 – Dec 09
                    </span>
                  </div>
                  <div className="mt-2 flex h-[62px] items-end gap-[3px] border-b border-l border-[#E4E4E4] pl-1">
                    {bars.map((height, index) => (
                      <span
                        key={index}
                        className={`flex-1 rounded-t-[2px] ${index === bars.length - 1 ? 'bg-brand-500' : index % 3 === 0 ? 'bg-brand-200' : 'bg-[#DCEBF7]'}`}
                        style={{ height: `${height}%` }}
                      />
                    ))}
                  </div>
                </div>
                <div className="rounded-[6px] border border-[#E4E4E4] bg-white p-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[5.5px] font-medium text-[#475467]">Salary Partition</p>
                    <span className="text-[4.5px] text-brand-700">Edit rule ›</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <svg viewBox="0 0 64 64" className="h-[62px] w-[62px] shrink-0" aria-hidden>
                      <circle
                        cx="32"
                        cy="32"
                        r="24"
                        fill="none"
                        stroke="#E4E4E4"
                        strokeWidth="8"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r="24"
                        fill="none"
                        stroke="#33A7F5"
                        strokeWidth="8"
                        strokeDasharray="108 151"
                        strokeLinecap="round"
                        transform="rotate(-90 32 32)"
                      />
                      <text
                        x="32"
                        y="30"
                        textAnchor="middle"
                        fontSize="7"
                        fontWeight="600"
                        fill="#171918"
                      >
                        ₦237,500
                      </text>
                      <text x="32" y="38" textAnchor="middle" fontSize="4.5" fill="#667085">
                        Remainder
                      </text>
                    </svg>
                    <div className="min-w-0 space-y-1 text-[4.5px] text-[#475467]">
                      <p className="flex items-center gap-1">
                        <span className="h-1 w-1 rounded-full bg-brand-500" /> Allocated
                      </p>
                      <p className="flex items-center gap-1">
                        <span className="h-1 w-1 rounded-full bg-[#D7D7D7]" /> Salary account
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Laptop base */}
          <div className="relative mx-auto -mt-[2px] h-[16px] w-full rounded-b-[14px] bg-gradient-to-b from-[#2b2e33] to-[#0d0f12] shadow-[0_26px_40px_-12px_rgba(0,0,0,0.9)]">
            <div
              className="absolute left-1/2 top-0 h-[5px] w-[16%] -translate-x-1/2 rounded-b-[6px] bg-[#0a0c0f]"
              aria-hidden
            />
          </div>
        </div>
      </div>
    </div>
  );
}
