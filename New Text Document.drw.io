<mxfile host="app.diagrams.net" modified="2026-12-24T06:00:00.000Z" agent="Antigravity" version="24.0.0">
  <diagram id="upload-complaints-flow" name="Upload Complaints Framework">
    <mxGraphModel dx="1420" dy="860" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1400" pageHeight="900" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>

        <!-- Title Banner -->
        <mxCell id="title" value="CYBER SENTINEL AI — Upload Complaints Framework (/upload-complaints)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#0B2046;strokeColor=#1E3A8A;fontColor=#FFFFFF;fontSize=16;fontStyle=1;align=center;" vertex="1" parent="1">
          <mxGeometry x="40" y="20" width="1320" height="50" as="geometry"/>
        </mxCell>

        <!-- Lane 1: Officer Input -->
        <mxCell id="lane1" value="1. OFFICER INPUT (/upload-complaints)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F8FAFC;strokeColor=#94A3B8;fontStyle=1;fontColor=#0B2046;verticalAlign=top;spacingTop=8;" vertex="1" parent="1">
          <mxGeometry x="40" y="95" width="230" height="290" as="geometry"/>
        </mxCell>
        <mxCell id="in_single" value="Single Complaint Form&#xa;(District, Category, LossINR,&#xa;UPI, Phone, Domain, Narrative)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EFF6FF;strokeColor=#1D4ED8;fontSize=11;fontColor=#0F172A;" vertex="1" parent="1">
          <mxGeometry x="60" y="140" width="190" height="80" as="geometry"/>
        </mxCell>
        <mxCell id="in_bulk" value="Bulk CSV / XLSX Upload&#xa;CaseRef, ReportingDistrict,&#xa;ScamCategory, LossINR,&#xa;CaseSummary, UPIHandle,&#xa;ContactPhone, PortalDomain,&#xa;EmailRef" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EFF6FF;strokeColor=#1D4ED8;fontSize=11;fontColor=#0F172A;" vertex="1" parent="1">
          <mxGeometry x="60" y="245" width="190" height="120" as="geometry"/>
        </mxCell>

        <!-- Lane 2: Frontend Validation -->
        <mxCell id="lane2" value="2. FRONTEND PARSING &amp; VALIDATION" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F8FAFC;strokeColor=#94A3B8;fontStyle=1;fontColor=#0B2046;verticalAlign=top;spacingTop=8;" vertex="1" parent="1">
          <mxGeometry x="310" y="95" width="250" height="290" as="geometry"/>
        </mxCell>
        <mxCell id="fe_parse" value="complaint-importer.ts&#xa;• Strip UTF-8 BOM (\\uFEFF)&#xa;• RFC-4180 CSV / XLSX parse&#xa;• Quoted commas &amp; whitespace" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#334155;fontSize=11;align=left;spacingLeft=10;" vertex="1" parent="1">
          <mxGeometry x="330" y="140" width="210" height="80" as="geometry"/>
        </mxCell>
        <mxCell id="fe_map" value="suggestColumnMapping()&#xa;• /^case.?ref$/ -&gt; complaintId&#xa;• ReportingDistrict -&gt; district&#xa;• LossINR -&gt; numeric (never NaN)&#xa;• CaseSummary -&gt; narrative" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#334155;fontSize=11;align=left;spacingLeft=10;" vertex="1" parent="1">
          <mxGeometry x="330" y="235" width="210" height="75" as="geometry"/>
        </mxCell>
        <mxCell id="fe_dedup" value="Preview &amp; Deduplication&#xa;valid | skippedDuplicate | invalid" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFBEB;strokeColor=#D97706;fontSize=11;fontStyle=1;fontColor=#92400E;" vertex="1" parent="1">
          <mxGeometry x="330" y="325" width="210" height="45" as="geometry"/>
        </mxCell>

        <!-- Lane 3: FastAPI Backend -->
        <mxCell id="lane3" value="3. FASTAPI BACKEND (127.0.0.1:8001)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F8FAFC;strokeColor=#94A3B8;fontStyle=1;fontColor=#0B2046;verticalAlign=top;spacingTop=8;" vertex="1" parent="1">
          <mxGeometry x="600" y="95" width="260" height="290" as="geometry"/>
        </mxCell>
        <mxCell id="be_auth" value="JWT Auth Guard&#xa;Authorization: Bearer &lt;token&gt;&#xa;Roles: admin | approver | investigator" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FEF2F2;strokeColor=#DC2626;fontSize=11;fontColor=#7F1D1D;" vertex="1" parent="1">
          <mxGeometry x="620" y="140" width="220" height="58" as="geometry"/>
        </mxCell>
        <mxCell id="be_api" value="Endpoints (complaints.py)&#xa;• POST /api/v1/complaints&#xa;• POST /api/v1/complaints/bulk-import-file&#xa;• map_row_to_draft_dict() (analytics.py)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#1E3A8A;fontSize=11;align=left;spacingLeft=10;" vertex="1" parent="1">
          <mxGeometry x="620" y="212" width="220" height="75" as="geometry"/>
        </mxCell>
        <mxCell id="be_ext" value="Indicator Extraction &amp; Correlation&#xa;Columns + CaseSummary text (deduped)&#xa;UPI • Phone • Domain • Email" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F0FDF4;strokeColor=#16A34A;fontSize=11;fontColor=#14532D;" vertex="1" parent="1">
          <mxGeometry x="620" y="300" width="220" height="70" as="geometry"/>
        </mxCell>

        <!-- Lane 4: PostgreSQL -->
        <mxCell id="lane4" value="4. POSTGRESQL DB" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F8FAFC;strokeColor=#94A3B8;fontStyle=1;fontColor=#0B2046;verticalAlign=top;spacingTop=8;" vertex="1" parent="1">
          <mxGeometry x="900" y="95" width="200" height="290" as="geometry"/>
        </mxCell>
        <mxCell id="db_main" value="cyber_sentinel_test&#xa;• complaints&#xa;• indicators&#xa;• evidence_items&#xa;• audit_logs (IST)" style="shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=14;fillColor=#E0E7FF;strokeColor=#3730A3;fontSize=11;fontStyle=1;fontColor=#1E1B4B;" vertex="1" parent="1">
          <mxGeometry x="920" y="155" width="160" height="170" as="geometry"/>
        </mxCell>

        <!-- Lane 5: Hydration & Response -->
        <mxCell id="lane5" value="5. RESULT &amp; HYDRATION" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F8FAFC;strokeColor=#94A3B8;fontStyle=1;fontColor=#0B2046;verticalAlign=top;spacingTop=8;" vertex="1" parent="1">
          <mxGeometry x="1140" y="95" width="220" height="290" as="geometry"/>
        </mxCell>
        <mxCell id="res_box" value="Import Result UI&#xa;• importedIds&#xa;• skippedDuplicates&#xa;• invalidRejected + reasons&#xa;• totalExtracted" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#16A34A;fontSize=11;align=left;spacingLeft=10;" vertex="1" parent="1">
          <mxGeometry x="1160" y="140" width="180" height="100" as="geometry"/>
        </mxCell>
        <mxCell id="hyd_box" value="InvestigationProvider&#xa;Auto-hydrates on login /&#xa;refresh from GET APIs&#xa;(complaints, indicators,&#xa;evidence, reports, audit,&#xa;fraud-network)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#EFF6FF;strokeColor=#1D4ED8;fontSize=11;fontColor=#0F172A;" vertex="1" parent="1">
          <mxGeometry x="1160" y="260" width="180" height="110" as="geometry"/>
        </mxCell>

        <!-- Bottom Downstream Screens Row -->
        <mxCell id="down_bar" value="6. DOWNSTREAM INVESTIGATION SCREENS (All fed by persisted CaseRef / Backend UUID)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#0B2046;strokeColor=#1E3A8A;fontColor=#FFFFFF;fontSize=12;fontStyle=1;verticalAlign=top;spacingTop=8;" vertex="1" parent="1">
          <mxGeometry x="40" y="430" width="1320" height="115" as="geometry"/>
        </mxCell>
        <mxCell id="ds1" value="Complaint Management&#xa;(Search by CaseRef)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#CBD5E1;fontSize=11;fontStyle=1;fontColor=#0B2046;" vertex="1" parent="1">
          <mxGeometry x="60" y="472" width="190" height="55" as="geometry"/>
        </mxCell>
        <mxCell id="ds2" value="Extracted Indicators&#xa;(UPI • Phone • Domain • Email)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#CBD5E1;fontSize=11;fontStyle=1;fontColor=#0B2046;" vertex="1" parent="1">
          <mxGeometry x="275" y="472" width="200" height="55" as="geometry"/>
        </mxCell>
        <mxCell id="ds3" value="Fraud Network Graph&#xa;(SHARED_UPI / HOSTING&#xa;e.g. 0501 &lt;-&gt; 0503)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#DCFCE7;strokeColor=#16A34A;fontSize=11;fontStyle=1;fontColor=#14532D;" vertex="1" parent="1">
          <mxGeometry x="500" y="472" width="200" height="55" as="geometry"/>
        </mxCell>
        <mxCell id="ds4" value="Workspace • Website •&#xa;Payment • Risk Analysis" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#CBD5E1;fontSize=11;fontStyle=1;fontColor=#0B2046;" vertex="1" parent="1">
          <mxGeometry x="725" y="472" width="195" height="55" as="geometry"/>
        </mxCell>
        <mxCell id="ds5" value="Evidence &amp; Chain of Custody&#xa;(SHA-256 Hash)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#CBD5E1;fontSize=11;fontStyle=1;fontColor=#0B2046;" vertex="1" parent="1">
          <mxGeometry x="945" y="472" width="195" height="55" as="geometry"/>
        </mxCell>
        <mxCell id="ds6" value="Reports &amp; Notices&#xa;(DOCX / PDF / TXT · IST)" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#CBD5E1;fontSize=11;fontStyle=1;fontColor=#0B2046;" vertex="1" parent="1">
          <mxGeometry x="1160" y="472" width="180" height="55" as="geometry"/>
        </mxCell>

        <!-- Arrows -->
        <mxCell id="e1" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#1D4ED8;strokeWidth=2;" edge="1" parent="1" source="in_single" target="be_auth"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="290" y="180"/><mxPoint x="290" y="118"/><mxPoint x="580" y="118"/><mxPoint x="580" y="169"/></Array></mxGeometry></mxCell>
        <mxCell id="e2" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#1D4ED8;strokeWidth=2;" edge="1" parent="1" source="in_bulk" target="fe_parse"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e3" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#334155;strokeWidth=2;" edge="1" parent="1" source="fe_parse" target="fe_map"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e4" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#334155;strokeWidth=2;" edge="1" parent="1" source="fe_map" target="fe_dedup"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e5" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#D97706;strokeWidth=2;" edge="1" parent="1" source="fe_dedup" target="be_auth"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e6" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#DC2626;strokeWidth=2;" edge="1" parent="1" source="be_auth" target="be_api"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e7" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#1E3A8A;strokeWidth=2;" edge="1" parent="1" source="be_api" target="be_ext"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e8" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#16A34A;strokeWidth=2;" edge="1" parent="1" source="be_ext" target="db_main"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e9" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#3730A3;strokeWidth=2;" edge="1" parent="1" source="db_main" target="res_box"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e10" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#3730A3;strokeWidth=2;" edge="1" parent="1" source="db_main" target="hyd_box"><mxGeometry relative="1" as="geometry"/></mxCell>
        <mxCell id="e11" style="edgeStyle=orthogonalEdgeStyle;rounded=0;strokeColor=#0B2046;strokeWidth=2;" edge="1" parent="1" source="hyd_box" target="down_bar"><mxGeometry relative="1" as="geometry"><Array as="points"><mxPoint x="1250" y="405"/><mxPoint x="700" y="405"/></Array></mxGeometry></mxCell>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
