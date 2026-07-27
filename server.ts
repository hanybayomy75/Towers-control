import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Serve the compiled single-file HTML as a downloadable attachment
  app.get("/api/download", async (req, res) => {
    try {
      console.log("Triggering programmatic build for download...");
      const { build: viteBuild } = await import("vite");
      await viteBuild();
      
      const compiledPath = path.join(process.cwd(), "dist", "index.dev.html");
      const targetPath = path.join(process.cwd(), "dist", "index.html");
      
      if (fs.existsSync(compiledPath)) {
        fs.copyFileSync(compiledPath, targetPath);
        // Also copy to root for general safety
        fs.copyFileSync(compiledPath, path.join(process.cwd(), "index.html"));
      }
      
      if (fs.existsSync(targetPath)) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="Jerusalem_Tower_App.html"');
        return res.sendFile(targetPath);
      }
      
      throw new Error("Compiled index.html not found");
    } catch (err: any) {
      console.error("Programmatic build failed, serving fallback:", err);
      const fallbackPath = path.join(process.cwd(), "dist", "index.html");
      if (fs.existsSync(fallbackPath)) {
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Content-Disposition", 'attachment; filename="Jerusalem_Tower_App.html"');
        res.sendFile(fallbackPath);
      } else {
        res.status(500).send("عذراً، لم يتم العثور على ملف التطبيق المدمج. الرجاء المحاولة مجدداً بعد ثوانٍ.");
      }
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom", // Use custom to handle index.dev.html
    });
    
    // Custom route to serve index.dev.html and transform it with Vite
    app.get("/", async (req, res, next) => {
      try {
        const template = fs.readFileSync(path.resolve(process.cwd(), "index.dev.html"), "utf-8");
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
