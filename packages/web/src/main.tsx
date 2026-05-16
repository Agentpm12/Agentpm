import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "./Layout.js";
import { HomePage } from "./pages/Home.js";
import { SkillPage } from "./pages/Skill.js";
import { PublishPage } from "./pages/Publish.js";
import { KeysPage } from "./pages/Keys.js";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/s/:author/:name" element={<SkillPage />} />
          <Route path="/s/:author/:name/:version" element={<SkillPage />} />
          <Route path="/publish" element={<PublishPage />} />
          <Route path="/keys" element={<KeysPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
