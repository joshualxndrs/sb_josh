"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Trash2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createNewSession, saveSessionData } from "@/lib/session-storage";

export default function Home() {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const router = useRouter();

  // Replace canvas-only preprocess with inline OpenCV.js preprocessing (perspective + enhancement).
  const preprocessImageToCanvas = async (file) => {
    // dynamically load OpenCV.js if needed
    if (!(window.cv && window.cv.Mat)) {
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://docs.opencv.org/4.x/opencv.js";
        s.async = true;
        s.onload = () => {
          const check = () =>
            window.cv && window.cv.Mat ? resolve() : setTimeout(check, 50);
          check();
        };
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }

    // helper to order quad points to [tl, tr, br, bl]
    const orderQuad = (pts) => {
      pts.sort((a, b) => a.x - b.x);
      const left = pts.slice(0, 2).sort((a, b) => a.y - b.y);
      const right = pts.slice(2, 4).sort((a, b) => a.y - b.y);
      return [left[0], right[0], right[1], left[1]];
    };

    // load image into a canvas then into cv.Mat
    const imgBitmap = await createImageBitmap(file);
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = imgBitmap.width;
    srcCanvas.height = imgBitmap.height;
    const sctx = srcCanvas.getContext("2d");
    sctx.drawImage(imgBitmap, 0, 0);

    const cv = window.cv;
    let src = cv.imread(srcCanvas); // RGBA
    const orig = src.clone();

    try {
      // optional downscale for performance
      const MAX_DIM = 1600;
      let ratio = 1;
      if (src.cols > MAX_DIM || src.rows > MAX_DIM) {
        ratio = Math.max(src.cols / MAX_DIM, src.rows / MAX_DIM);
        const dsize = new cv.Size(
          Math.round(src.cols / ratio),
          Math.round(src.rows / ratio)
        );
        cv.resize(src, src, dsize, 0, 0, cv.INTER_AREA);
      }

      // grayscale + blur + edge detect
      const gray = new cv.Mat();
      cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
      cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
      const edges = new cv.Mat();
      cv.Canny(gray, edges, 75, 200);

      // find contours
      const contours = new cv.MatVector();
      const hierarchy = new cv.Mat();
      cv.findContours(
        edges,
        contours,
        hierarchy,
        cv.RETR_LIST,
        cv.CHAIN_APPROX_SIMPLE
      );

      // pick largest 4-point contour
      let maxArea = 0;
      let bestQuad = null;
      for (let i = 0; i < contours.size(); i++) {
        const cnt = contours.get(i);
        const area = cv.contourArea(cnt);
        if (area < 1000) {
          cnt.delete();
          continue;
        }
        const peri = cv.arcLength(cnt, true);
        const approx = new cv.Mat();
        cv.approxPolyDP(cnt, approx, 0.02 * peri, true);
        if (approx.rows === 4 && area > maxArea) {
          maxArea = area;
          if (bestQuad) bestQuad.delete();
          bestQuad = approx.clone();
        }
        approx.delete();
        cnt.delete();
      }

      // warp perspective if quad found
      let warped = new cv.Mat();
      if (bestQuad) {
        const pts = [];
        for (let i = 0; i < 4; i++) {
          pts.push({
            x: Math.round(bestQuad.intAt(i, 0) * ratio),
            y: Math.round(bestQuad.intAt(i, 1) * ratio),
          });
        }
        const ordered = orderQuad(pts);

        const widthA = Math.hypot(
          ordered[2].x - ordered[3].x,
          ordered[2].y - ordered[3].y
        );
        const widthB = Math.hypot(
          ordered[1].x - ordered[0].x,
          ordered[1].y - ordered[0].y
        );
        const maxWidth = Math.max(Math.round(widthA), Math.round(widthB));

        const heightA = Math.hypot(
          ordered[1].x - ordered[2].x,
          ordered[1].y - ordered[2].y
        );
        const heightB = Math.hypot(
          ordered[0].x - ordered[3].x,
          ordered[0].y - ordered[3].y
        );
        const maxHeight = Math.max(Math.round(heightA), Math.round(heightB));

        const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
          ordered[0].x,
          ordered[0].y,
          ordered[1].x,
          ordered[1].y,
          ordered[2].x,
          ordered[2].y,
          ordered[3].x,
          ordered[3].y,
        ]);
        const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
          0,
          0,
          maxWidth - 1,
          0,
          maxWidth - 1,
          maxHeight - 1,
          0,
          maxHeight - 1,
        ]);
        const M = cv.getPerspectiveTransform(srcTri, dstTri);
        cv.warpPerspective(
          orig,
          warped,
          M,
          new cv.Size(maxWidth, maxHeight),
          cv.INTER_LINEAR,
          cv.BORDER_CONSTANT,
          new cv.Scalar()
        );
        srcTri.delete();
        dstTri.delete();
        M.delete();
        bestQuad.delete();
      } else {
        // fallback: use original image converted to gray
        cv.cvtColor(orig, warped, cv.COLOR_RGBA2GRAY);
      }

      // ensure single-channel grayscale result
      let result = new cv.Mat();
      if (warped.type() !== cv.CV_8UC1) {
        cv.cvtColor(warped, result, cv.COLOR_RGBA2GRAY);
      } else {
        result = warped.clone();
      }

      // CLAHE (if available) to boost local contrast
      try {
        const clahe = new cv.CLAHE(2.0, new cv.Size(8, 8));
        clahe.apply(result, result);
        clahe.delete();
      } catch (e) {
        // ignore if CLAHE missing in this build
      }

      // adaptive threshold to make text crisp
      cv.adaptiveThreshold(
        result,
        result,
        255,
        cv.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv.THRESH_BINARY,
        25,
        15
      );

      // show to output canvas and return Blob
      const outCanvas = document.createElement("canvas");
      outCanvas.width = result.cols;
      outCanvas.height = result.rows;
      cv.imshow(outCanvas, result);

      const blob = await new Promise((res) =>
        outCanvas.toBlob((b) => res(b), "image/png", 0.95)
      );

      // cleanup mats
      try {
        src.delete();
      } catch {}
      try {
        orig.delete();
      } catch {}
      try {
        gray.delete();
      } catch {}
      try {
        edges.delete();
      } catch {}
      try {
        contours.delete();
      } catch {}
      try {
        hierarchy.delete();
      } catch {}
      try {
        warped.delete();
      } catch {}
      try {
        result.delete();
      } catch {}

      return blob;
    } catch (err) {
      // attempt cleanup on error
      try {
        src.delete();
      } catch {}
      try {
        orig.delete();
      } catch {}
      throw err;
    }
  };

  const extractTextFromImage = async (file) => {
    try {
      const { createWorker } = await import("tesseract.js");

      const worker = await createWorker();

      const preprocessedBlob = await preprocessImageToCanvas(file);
      const result = await worker.recognize(preprocessedBlob);

      await worker.terminate();

      return result.data.text;
    } catch (error) {
      console.error("[v0] Text extraction error:", error);
      return "";
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      }));
      setSelectedFiles((prev) => [...prev, ...newFiles]);
    }
  };

  const handleDelete = (index) => {
    setSelectedFiles((prev) => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  };

  const handleScan = async () => {
    if (selectedFiles.length === 0) return;

    setIsExtracting(true);
    try {
      // Extract text from all selected images
      const extractedTexts = await Promise.all(
        selectedFiles.map((item) => extractTextFromImage(item.file))
      );

      // Create a new session and save extracted text
      const sessionId = createNewSession();
      saveSessionData(sessionId, {
        extractedTexts,
        fileNames: selectedFiles.map((item) => item.file.name),
      });

      // Navigate to scanned-bill page with session ID
      router.push(`/scanned-bill?session=${sessionId}`);
    } catch (error) {
      console.error("[v0] Scan error:", error);
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col items-center justify-center gap-8">
        {/* Title and Subtitle */}
        <div className="text-center space-y-2">
          <h1 className="text-5xl font-bold text-foreground">Testing Title</h1>
          <p className="text-lg text-muted-foreground">testing subtitle</p>
        </div>

        {/* Scan Bill Panel */}
        <div className="w-full border border-border rounded-lg p-6 bg-card">
          <div className="space-y-3 mb-4">
            <h2 className="text-xl font-semibold text-foreground">Scan Bill</h2>
            <p className="text-sm text-muted-foreground">
              scan bill to detect items automatically
            </p>
          </div>

          {selectedFiles.length > 0 ? (
            <div className="space-y-4">
              {selectedFiles.map((item, index) => (
                <div key={index} className="space-y-3">
                  <div className="w-full border-2 border-dashed border-border rounded-lg p-4 flex flex-col items-center justify-center bg-muted/30 overflow-hidden">
                    <div className="relative w-full h-40">
                      <Image
                        src={item.preview || "/placeholder.svg"}
                        alt={`Preview ${index + 1}`}
                        fill
                        className="object-contain"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground text-center mt-2 truncate w-full px-2">
                      {item.file.name}
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 bg-transparent"
                      onClick={() => handleDelete(index)}
                      disabled={isExtracting}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}

              <label htmlFor="file-upload" className="cursor-pointer block">
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="w-full bg-transparent"
                >
                  <span className="flex items-center justify-center gap-2">
                    <Upload className="w-4 h-4" />
                    Add More Photos
                  </span>
                </Button>
              </label>
              <input
                id="file-upload"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                multiple
                disabled={isExtracting}
              />

              <Button
                onClick={handleScan}
                className="w-full"
                disabled={isExtracting || selectedFiles.length === 0}
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Extracting Text...
                  </>
                ) : (
                  "Scan All Photos"
                )}
              </Button>
            </div>
          ) : (
            <div className="w-full">
              <label htmlFor="file-upload" className="cursor-pointer">
                <Button asChild size="lg" className="w-full">
                  <span className="flex items-center justify-center gap-2">
                    <Upload className="w-5 h-5" />
                    Upload Photo
                  </span>
                </Button>
              </label>
              <input
                id="file-upload"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                multiple
              />
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-4 w-full">
          <div className="flex-1 h-px bg-border" />
          <span className="text-muted-foreground font-medium">or</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Manually Insert Section */}
        <div className="w-full space-y-3">
          <h2 className="text-xl font-semibold text-foreground">
            manually insert
          </h2>
          <Link href="/items" className="block">
            <Button
              variant="outline"
              size="sm"
              className="w-full bg-transparent"
            >
              add items
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
