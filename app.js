// Civic Incident Dashboard
// Loads the JSON file produced by the Logic App and displays it.
// This file does not calculate anything - it only formats and displays
// values that already exist in dashboard-data.json.

const DATA_FILE = "./data/dashboard-data.json";

fetch(DATA_FILE, { cache: "no-store" })
  .then(response => response.json())
  .then(data => {

    // --- Last updated (formatted for readability in the header badge) ---
    // Logic Apps / .NET emit timestamps with up to 7 fractional-second
    // digits (e.g. "2026-08-10T08:36:36.7468439Z"). That's not valid per
    // the JS spec (max 3 digits), so Safari/WebKit returns Invalid Date
    // for it even though Chrome/V8 parses it leniently. Truncate to
    // milliseconds (3 digits) before parsing so it works everywhere.
    const normalizedTimestamp = String(data.lastUpdated).replace(
      /(\.\d{3})\d+(Z)?$/,
      "$1$2"
    );
    const updatedDate = new Date(normalizedTimestamp);
    const formatted = isNaN(updatedDate.getTime())
      ? data.lastUpdated
      : updatedDate.toLocaleString("en-AU", {
          day: "numeric", month: "short", year: "numeric",
          hour: "2-digit", minute: "2-digit"
        });
    document.getElementById("lastUpdated").textContent = formatted;

    // --- KPIs ---
    document.getElementById("totalIncidents").textContent =
      data.metrics.totalIncidents;

    document.getElementById("openIncidents").textContent =
      data.metrics.openIncidents;

    document.getElementById("resolvedIncidents").textContent =
      data.metrics.resolvedIncidents;

    document.getElementById("inProgressIncidents").textContent =
      data.metrics.inProgressIncidents;

    // --- Bar chart: incidents by category ---
    const labels = data.byCategory.map(x => x.category);
    const values = data.byCategory.map(x => x.count);

    new Chart(document.getElementById("categoryChart"), {
      type: "bar",
      data: {
        labels: labels,
        datasets: [{
          label: "Incidents by Category",
          data: values,
          backgroundColor: "#4a90d9"
        }]
      },
      options: {
        scales: {
          y: { beginAtZero: true }
        }
      }
    });

    // --- Pie chart: incidents by priority ---
    const priorityLabels = data.byPriority.map(x => x.priority);
    const priorityValues = data.byPriority.map(x => x.count);

    // Colours are matched to priority meaning, not just decorative -
    // High/Medium/Low map to red/amber/green, a common severity convention.
    const priorityColours = data.byPriority.map(p => {
      if (p.priority === "High") return "#d9534f";
      if (p.priority === "Medium") return "#f0ad4e";
      return "#5cb85c"; // Low
    });

    new Chart(document.getElementById("priorityChart"), {
      type: "pie",
      data: {
        labels: priorityLabels,
        datasets: [{
          label: "Incidents by Priority",
          data: priorityValues,
          backgroundColor: priorityColours
        }]
      },
      options: {
        plugins: {
          legend: { position: "bottom" },
          tooltip: {
            callbacks: {
              label: context => {
                const value = context.parsed;
                const total = context.dataset.data.reduce((sum, item) => sum + item, 0);
                const percent = total ? ((value / total) * 100).toFixed(1) : "0.0";
                return `${context.label}: ${value} (${percent}%)`;
              }
            }
          }
        }
      }
    });

    // --- Recent incidents table ---
    const tableBody = document.getElementById("recentTableBody");

    const normalizeStatusClass = status => {
      const value = String(status).toLowerCase();
      if (value.includes("open")) return "open";
      if (value.includes("resolved") || value.includes("closed") || value.includes("complete")) return "resolved";
      if (value.includes("progress")) return "in-progress";
      if (value.includes("pending")) return "pending";
      return "other";
    };

    const normalizePriorityClass = priority => {
      const value = String(priority).toLowerCase();
      if (value.includes("high")) return "high";
      if (value.includes("medium")) return "medium";
      if (value.includes("low")) return "low";
      return "other";
    };

    data.recentRecords.forEach(r => {
      const row = document.createElement("tr");

      const idCell = document.createElement("td");
      idCell.textContent = r.incident_id;

      const dateCell = document.createElement("td");
      dateCell.textContent = r.reported_date;

      const suburbCell = document.createElement("td");
      suburbCell.textContent = r.suburb;

      const categoryCell = document.createElement("td");
      categoryCell.textContent = r.category;

      const statusCell = document.createElement("td");
      const statusTag = document.createElement("span");
      statusTag.className = `status-tag ${normalizeStatusClass(r.status)}`;
      statusTag.textContent = r.status;
      statusCell.appendChild(statusTag);

      const priorityCell = document.createElement("td");
      const priorityTag = document.createElement("span");
      priorityTag.className = `priority-tag ${normalizePriorityClass(r.priority)}`;
      priorityTag.textContent = r.priority;
      priorityCell.appendChild(priorityTag);

      row.append(idCell, dateCell, suburbCell, categoryCell, statusCell, priorityCell);
      tableBody.appendChild(row);
    });

  })
  .catch(error => {
    document.getElementById("lastUpdated").textContent =
      "Could not load dashboard data. Please try again shortly.";
    console.error("Error loading dashboard data:", error);
  });