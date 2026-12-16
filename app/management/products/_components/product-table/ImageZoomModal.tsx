"use client";

import { X } from "lucide-react";

interface ImageZoomModalProps {
  zoomedImage: string;
  setZoomedImage: (url: string | null) => void;
}

export default function ImageZoomModal({
  zoomedImage,
  setZoomedImage,
}: ImageZoomModalProps) {
  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 md:p-8 animate-in fade-in duration-200"
      onClick={() => setZoomedImage(null)}
    >
      {/* Şık, Beyaz ve Kare Formatta (aspect-square) Modal Gövdesi */}
      <div
        className="relative bg-white p-4 rounded-2xl shadow-2xl w-full max-w-sm md:max-w-md aspect-square flex flex-col items-center justify-center animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Şık Kırmızı Kapatma Butonu */}
        <button
          onClick={() => setZoomedImage(null)}
          className="absolute top-8 right-8 w-10 h-10 bg-red-50 text-[#dc3545] rounded-lg flex items-center justify-center hover:bg-[#dc3545] hover:text-white border border-[#e09d9d] transition-all duration-200 z-10 shadow-sm"
        >
          <X size={20} strokeWidth={2.5} />
        </button>

        {/* Görsel Çerçevesi */}
        <div className="w-full h-full flex items-center justify-center rounded-sm bg-slate-50 border border-slate-100 overflow-hidden relative">
          <img
            src={zoomedImage}
            alt="Büyütülmüş Ürün Görseli"
            className="max-w-full max-h-full object-contain mix-blend-multiply"
          />
        </div>
      </div>
    </div>
  );
}
