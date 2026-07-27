import express from "express";
import cors from "cors";
import routes from "./routes";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/api", routes);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`URL checker API listening on http://localhost:${PORT}`);
});
