"use client";

import { useState } from "react";
import { MarkerList } from "@/components/marker-list";
import { SearchInput } from "@/components/search-input";
import type { Marker } from "@/lib/types";

interface MarkerSidebarProps {
  markers: Marker[];
  activeMarkerId: string | null;
  openMobile: boolean;
  onCloseMobile: () => void;
  onSelect: (marker: Marker) => void;
  onEdit: (marker: Marker) => void;
  onDelete: (marker: Marker) => void;
  draggableMarkers?: boolean;
  groupByGroup?: boolean;
}

export function MarkerSidebar(props: MarkerSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <>
      <aside className="hidden w-full max-w-sm border-l border-slate-200 bg-slate-50 p-4 lg:block h-full overflow-y-auto dark:border-slate-800 dark:bg-slate-900/50">
        <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">Marcadores</h2>
        <div className="mb-4">
          <SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Buscar marcadores..." ariaLabel="Buscar marcadores" />
        </div>
        <MarkerList
          markers={props.markers}
          activeMarkerId={props.activeMarkerId}
          onSelect={props.onSelect}
          onEdit={props.onEdit}
          onDelete={props.onDelete}
          draggableItems={props.draggableMarkers}
          groupByGroup={props.groupByGroup}
          filter={searchQuery}
        />
      </aside>

      {props.openMobile ? (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={props.onCloseMobile}>
          <aside
            className="absolute right-0 top-0 h-full w-[85%] max-w-sm bg-white p-4 shadow-xl dark:bg-slate-900 dark:shadow-2xl dark:shadow-black"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Marcadores</h2>
              <button
                type="button"
                onClick={props.onCloseMobile}
                className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 dark:border-slate-600 dark:text-slate-300"
              >
                Fechar
              </button>
            </div>
            <div className="mb-4">
              <SearchInput value={searchQuery} onChange={setSearchQuery} placeholder="Buscar marcadores..." ariaLabel="Buscar marcadores" />
            </div>
            <div className="h-[calc(100%-6rem)] overflow-y-auto">
              <MarkerList
                markers={props.markers}
                activeMarkerId={props.activeMarkerId}
                onSelect={props.onSelect}
                onEdit={props.onEdit}
                onDelete={props.onDelete}
                draggableItems={props.draggableMarkers}
                groupByGroup={props.groupByGroup}
                filter={searchQuery}
              />
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
