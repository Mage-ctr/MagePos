import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats, CameraDevice } from "html5-qrcode";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, X, RefreshCw, AlertCircle, HelpCircle, Volume2, VolumeX, Smartphone, Check, Zap } from "lucide-react";

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (barcode: string) => void;
  title?: string;
  placeholderText?: string;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
  title = "Escáner de Código de Barras",
  placeholderText = "Enfoque el código de barras en el recuadro"
}) => {
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isMuted, setIsMuted] = useState<boolean>(() => localStorage.getItem("scanner_muted") === "true");
  const [isContinuous, setIsContinuous] = useState<boolean>(() => localStorage.getItem("scanner_continuous") === "true");
  const [lastScannedCode, setLastScannedCode] = useState<string>("");
  const [lastScannedTime, setLastScannedTime] = useState<number>(0);
  const [isTorchSupported, setIsTorchSupported] = useState<boolean>(false);
  const [isTorchOn, setIsTorchOn] = useState<boolean>(false);

  const qrCodeInstanceRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = "mobile-barcode-reader-stage";

  // Synthesize pleasant scan beep using Web Audio API (Offline & Zero-latency)
  const triggerBeepAndVibrate = () => {
    if ("vibrate" in navigator) {
      navigator.vibrate(120); // standard feedback vibrate
    }

    if (isMuted) return;

    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(1100, audioCtx.currentTime); // Crystal clear beep
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);

      oscillator.start();
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.12);
      oscillator.stop(audioCtx.currentTime + 0.12);
    } catch (e) {
      console.warn("Web Audio Beep not supported or blocked by user gesture:", e);
    }
  };

  useEffect(() => {
    localStorage.setItem("scanner_muted", String(isMuted));
  }, [isMuted]);

  useEffect(() => {
    localStorage.setItem("scanner_continuous", String(isContinuous));
  }, [isContinuous]);

  // Request cameras list and initialize
  useEffect(() => {
    if (!isOpen) return;

    setErrorMsg("");
    setLastScannedCode("");
    setIsScanning(false);
    setIsTorchOn(false);
    setIsTorchSupported(false);

    // Give the DOM a tiny bit to render the reader div container
    const initTimer = setTimeout(() => {
      Html5Qrcode.getCameras()
        .then((devices) => {
          if (devices && devices.length > 0) {
            setCameras(devices);
            
            // Prefer back/external camera ("environment")
            const environmentCamera = devices.find(
              (device) =>
                device.label.toLowerCase().includes("back") ||
                device.label.toLowerCase().includes("entorno") ||
                device.label.toLowerCase().includes("trasera") ||
                device.label.toLowerCase().includes("cámara 0")
            );

            const chosenCamera = environmentCamera || devices[0];
            setSelectedCameraId(chosenCamera.id);
            startScanner(chosenCamera.id);
          } else {
            setErrorMsg("No se detectaron cámaras en su dispositivo.");
          }
        })
        .catch((err) => {
          console.error("Camera access failed", err);
          setErrorMsg(
            "Acceso denegado a la cámara. Por favor autorice los permisos de cámara de su navegador para poder escanear."
          );
        });
    }, 250);

    return () => {
      clearTimeout(initTimer);
      stopScanner();
    };
  }, [isOpen]);

  const startScanner = async (cameraId: string) => {
    try {
      if (qrCodeInstanceRef.current) {
        await stopScanner();
      }

      const html5QrCode = new Html5Qrcode(scannerContainerId);
      qrCodeInstanceRef.current = html5QrCode;

      setIsScanning(true);
      setErrorMsg("");

      const formats = [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.CODE_93,
        Html5QrcodeSupportedFormats.ITF,
        Html5QrcodeSupportedFormats.QR_CODE
      ];

      await html5QrCode.start(
        cameraId,
        {
          fps: 15,
          qrbox: (videoWidth, videoHeight) => {
            // Perfect horizontal barcode box for grocery / market items
            const width = Math.min(videoWidth * 0.85, 360);
            const height = Math.min(videoHeight * 0.45, 180);
            return { width, height };
          },
          aspectRatio: 1.777778 // preference for wide screen EAN scanner
        },
        (decodedText) => {
          handleOnScanSuccess(decodedText);
        },
        () => {
          // Failure callback is triggered constantly when no code detected,
          // keeping it empty avoids slow logging or UI lags.
        }
      );

      // Check if torch/flash is supported by current camera
      const state = html5QrCode.getRunningTrackCameraCapabilities();
      if (state && (state as any).torch) {
        setIsTorchSupported(true);
      } else {
        setIsTorchSupported(false);
      }

    } catch (err: any) {
      console.error("Error starting camera: ", err);
      // Fallback: try environment facingMode instead of ID direct
      try {
        if (qrCodeInstanceRef.current) {
          const qr = qrCodeInstanceRef.current;
          await qr.start(
            { facingMode: "environment" },
            {
              fps: 15,
              qrbox: (w, h) => {
                const width = Math.min(w * 0.85, 340);
                const height = Math.min(h * 0.45, 170);
                return { width, height };
              }
            },
            (text) => handleOnScanSuccess(text),
            () => {}
          );
          setIsScanning(true);
          setErrorMsg("");
        }
      } catch (innerErr: any) {
        setErrorMsg(`Imposible iniciar transmisión de cámara. Detalles: ${innerErr?.message || innerErr}`);
        setIsScanning(false);
      }
    }
  };

  const handleOnScanSuccess = (decodedText: string) => {
    const textTrimmed = decodedText.trim();
    if (!textTrimmed) return;

    // Debounce scan of the exact SAME barcode within 2 seconds
    const now = Date.now();
    if (textTrimmed === lastScannedCode && now - lastScannedTime < 2000) {
      return;
    }

    setLastScannedCode(textTrimmed);
    setLastScannedTime(now);
    triggerBeepAndVibrate();

    // Bubble up barcode scanned event
    onScan(textTrimmed);

    if (!isContinuous) {
      // Auto-close on single scan mode
      setTimeout(() => {
        onClose();
      }, 300);
    }
  };

  const stopScanner = async () => {
    if (qrCodeInstanceRef.current && qrCodeInstanceRef.current.isScanning) {
      try {
        await qrCodeInstanceRef.current.stop();
      } catch (err) {
        console.warn("Failed to stop scanner cleanly:", err);
      }
    }
    qrCodeInstanceRef.current = null;
    setIsScanning(false);
    setIsTorchOn(false);
  };

  const toggleTorch = async () => {
    if (!qrCodeInstanceRef.current || !isTorchSupported) return;
    try {
      const nextTorchState = !isTorchOn;
      const capabilities = qrCodeInstanceRef.current.getRunningTrackCameraCapabilities();
      if (capabilities && (capabilities as any).torch) {
        await qrCodeInstanceRef.current.applyVideoConstraints({
          advanced: [{ torch: nextTorchState } as any]
        });
        setIsTorchOn(nextTorchState);
      }
    } catch (e) {
      console.warn("Error toggling torch:", e);
    }
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const camId = e.target.value;
    setSelectedCameraId(camId);
    startScanner(camId);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-sm flex flex-col items-center justify-between p-4 md:p-6 select-none touch-callout-none animate-in fade-in duration-200">
      
      {/* Top Header */}
      <div className="w-full max-w-lg flex items-center justify-between py-2 text-white shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-pos-accent/25 flex items-center justify-center border border-pos-accent/40 text-pos-accent animate-pulse">
            <Camera size={20} className="text-blue-400" />
          </div>
          <div>
            <h2 className="text-md sm:text-lg font-black tracking-tight">{title}</h2>
            <p className="text-[10px] sm:text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">
              {isContinuous ? "MODO SEGUIDOR / CONTINUO" : "MODO LECTURA ÚNICA"}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-white transition-all"
        >
          <X size={20} />
        </button>
      </div>

      {/* Main Scanner Canvas Frame */}
      <div className="relative w-full max-w-md flex-1 flex flex-col items-center justify-center my-4 overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950 shadow-2xl">
        <div className="absolute inset-0 z-0">
          <div id={scannerContainerId} className="w-full h-full [&>video]:object-cover [&>video]:w-full [&>video]:h-full" />
        </div>

        {/* Floating Scanner Grid/Reticle on top of camera stream */}
        {isScanning && (
          <div className="absolute inset-0 pointer-events-none flex flex-col justify-between items-center p-6 z-10">
            <div className="text-white/60 text-xs sm:text-sm font-semibold tracking-wide text-center bg-black/40 px-4 py-2 rounded-full backdrop-blur-sm">
              {placeholderText}
            </div>

            {/* Glowing Border scan rect box */}
            <div className="relative w-4/5 h-[160px] max-w-[320px] max-h-[160px] border-2 border-white/20 rounded-2xl flex items-center justify-center animate-pulse shadow-[0_0_50px_rgba(30,64,175,0.2)]">
              
              {/* Animated Laser lines */}
              <div className="absolute left-0 right-0 h-0.5 bg-red-500 opacity-80 animate-[bounce_3s_infinite] shadow-[0_0_12px_#ef4444]" />
              
              {/* Corner brackets */}
              <div className="absolute -top-[3px] -left-[3px] w-5 h-5 border-t-4 border-l-4 border-pos-success rounded-tl" />
              <div className="absolute -top-[3px] -right-[3px] w-5 h-5 border-t-4 border-r-4 border-pos-success rounded-tr" />
              <div className="absolute -bottom-[3px] -left-[3px] w-5 h-5 border-b-4 border-l-4 border-pos-success rounded-bl" />
              <div className="absolute -bottom-[3px] -right-[3px] w-5 h-5 border-b-4 border-r-4 border-pos-success rounded-br" />

              {/* Status scan code indicator */}
              {lastScannedCode && (
                <div className="absolute -bottom-14 bg-emerald-500 text-white font-mono font-black text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-lg border border-emerald-400">
                  <Check size={12} strokeWidth={4} /> {lastScannedCode}
                </div>
              )}
            </div>

            {/* Flash / Torch Toggle */}
            <div className="flex gap-3">
              {isTorchSupported && (
                <button
                  onClick={toggleTorch}
                  className={`p-4 rounded-full transition-all border ${
                    isTorchOn 
                      ? "bg-yellow-500 text-black border-yellow-400 shadow-[0_0_15px_rgba(234,179,8,0.55)]" 
                      : "bg-black/50 text-white/80 border-white/10 hover:bg-black/70"
                  }`}
                  title="Linterna / Flash"
                >
                  <Zap size={20} className={isTorchOn ? "fill-current" : ""} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Error State Overlay */}
        {errorMsg && (
          <div className="absolute inset-0 bg-slate-900 border border-slate-800 p-6 flex flex-col justify-center items-center text-center z-20 text-white">
            <AlertCircle size={48} className="text-red-500 mb-4" />
            <h4 className="font-bold text-lg mb-2">Error de Inicialización</h4>
            <p className="text-sm text-slate-400 max-w-sm leading-relaxed mb-6">{errorMsg}</p>
            <div className="flex flex-col gap-3 w-64">
              <button
                onClick={() => {
                  setErrorMsg("");
                  if (selectedCameraId) startScanner(selectedCameraId);
                }}
                className="w-full bg-pos-accent text-white py-3 rounded-xl font-bold hover:bg-pos-accent/90 flex items-center justify-center gap-2"
              >
                <RefreshCw size={16} /> Reintentar
              </button>
              <button
                onClick={onClose}
                className="w-full bg-white/10 border border-white/20 text-white py-3 rounded-xl font-bold hover:bg-white/20"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Control panel & Settings at Bottom */}
      <div className="w-full max-w-lg bg-slate-900/60 p-4 rounded-3xl border border-white/10 backdrop-blur-md shrink-0 mb-2 space-y-4">
        
        {/* Toggle switches */}
        <div className="grid grid-cols-2 gap-3 text-white">
          <button
            onClick={() => setIsContinuous(!isContinuous)}
            className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
              isContinuous 
                ? "bg-pos-accent/20 border-pos-accent text-white" 
                : "bg-black/20 border-white/5 text-slate-400 hover:bg-black/30"
            }`}
          >
            <div className="flex flex-col items-start text-left">
              <span className="text-xs font-black">Escanear Continuo</span>
              <span className="text-[9px] opacity-70">Para múltiples códigos</span>
            </div>
            <div className={`w-10 h-6 pl-1 rounded-full flex items-center transition-all ${isContinuous ? "bg-pos-success justify-end pr-1" : "bg-slate-700 justify-start"}`}>
              <div className="w-4 h-4 bg-white rounded-full shadow" />
            </div>
          </button>

          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
              !isMuted 
                ? "bg-slate-800 border-white/10 text-white" 
                : "bg-slate-800/40 border-white/5 text-slate-500"
            }`}
          >
            <div className="flex flex-col items-start text-left">
              <span className="text-xs font-black">Sonido Beep</span>
              <span className="text-[9px] opacity-70">{!isMuted ? "Confirmación sonora" : "Silencioso"}</span>
            </div>
            <div>
              {!isMuted ? <Volume2 size={16} className="text-pos-success" /> : <VolumeX size={16} />}
            </div>
          </button>
        </div>

        {/* Multi-cams select dropdown */}
        {cameras.length > 1 && (
          <div className="space-y-1.5">
            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <Smartphone size={10} /> Cambiar Cámara
            </label>
            <div className="relative">
              <select
                value={selectedCameraId}
                onChange={handleCameraChange}
                className="w-full bg-black/40 border border-white/10 text-white rounded-xl p-3.5 pl-4 pr-10 text-sm outline-none focus:border-pos-accent appearance-none"
              >
                {cameras.map((device) => (
                  <option key={device.id} value={device.id} className="bg-slate-950 text-white text-xs">
                    {device.label || `Cámara ${cameras.indexOf(device) + 1}`}
                  </option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400">
                <RefreshCw size={14} className="animate-spin-slow" />
              </div>
            </div>
          </div>
        )}

        {/* Footer info tip */}
        <div className="flex items-start gap-2.5 bg-white/5 p-3 rounded-2xl border border-white/5">
          <HelpCircle size={14} className="text-slate-400 shrink-0 mt-0.5" />
          <p className="text-[10px] text-slate-400 leading-normal">
            Sostenga el teléfono estable a unos 10-15 cm del producto. El sistema detecta y carga el producto automáticamente en el POS en milisegundos.
          </p>
        </div>
      </div>
    </div>
  );
};
