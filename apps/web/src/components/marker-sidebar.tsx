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
      <aside className="hidden h-full w-full max-w-sm overflow-y-auto border-l border-slate-800/60 bg-slate-900/60 p-4 lg:block">
        <h2 className="mb-3 text-base font-semibold text-slate-100">Marcadores</h2>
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
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" onClick={props.onCloseMobile}>
          <aside
            className="absolute right-0 top-0 h-full w-[85%] max-w-sm border-l border-slate-800/60 bg-slate-900 p-4 shadow-2xl shadow-black"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-100">Marcadores</h2>
              <button
                type="button"
                onClick={props.onCloseMobile}
                className="rounded-xl border border-slate-700 px-2 py-1 text-xs text-slate-300 transition-all duration-200 ease-in-out hover:bg-slate-800"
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
