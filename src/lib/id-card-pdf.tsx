import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { Belt, GradingSystem } from "@prisma/client";
import { BRAND } from "@/config/logos";
import { beltLabelFor } from "@/config/grading";

export interface IdCardData {
  cardNo: string;
  fullName: string;
  belt: Belt;
  gradingSystem: GradingSystem;
  clubName: string;
  expiresAt: Date;
  photoDataUrl?: string | null;
  qrDataUrl: string; // PNG data URL of the verification QR
  federationLogoDataUrl?: string | null;
}

// Credit-card aspect ratio (85.6 × 54 mm) in points (×2.834).
const CARD = { width: 242, height: 153 };

const styles = StyleSheet.create({
  page: { padding: 24, fontSize: 9, fontFamily: "Helvetica" },
  card: {
    width: CARD.width,
    height: CARD.height,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: BRAND.green,
    overflow: "hidden",
  },
  band: {
    backgroundColor: BRAND.green,
    color: "white",
    paddingVertical: 4,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 8, fontFamily: "Helvetica-Bold" },
  body: { flexDirection: "row", padding: 8, gap: 8 },
  photo: { width: 56, height: 70, borderRadius: 4, objectFit: "cover", backgroundColor: "#eee" },
  fields: { flex: 1, gap: 2 },
  name: { fontSize: 11, fontFamily: "Helvetica-Bold", color: "#111" },
  label: { color: "#888", fontSize: 7 },
  value: { fontSize: 9, color: "#222" },
  qr: { width: 52, height: 52 },
  footer: {
    position: "absolute",
    bottom: 6,
    left: 8,
    right: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 6,
    color: "#999",
  },
});

function IdCardDocument(d: IdCardData) {
  return (
    <Document title={`FRMJJ ID — ${d.cardNo}`}>
      <Page size="A6" style={styles.page}>
        <View style={styles.card}>
          <View style={styles.band}>
            <Text style={styles.title}>FÉDÉRATION ROYALE MAROCAINE DE JU-JITSU</Text>
            {d.federationLogoDataUrl ? (
              <Image src={d.federationLogoDataUrl} style={{ width: 16, height: 16 }} />
            ) : null}
          </View>
          <View style={styles.body}>
            {d.photoDataUrl ? (
              <Image src={d.photoDataUrl} style={styles.photo} />
            ) : (
              <View style={styles.photo} />
            )}
            <View style={styles.fields}>
              <Text style={styles.name}>{d.fullName}</Text>
              <Text style={styles.label}>Grade</Text>
              <Text style={styles.value}>{beltLabelFor(d.gradingSystem, d.belt)}</Text>
              <Text style={styles.label}>Club</Text>
              <Text style={styles.value}>{d.clubName}</Text>
            </View>
            <Image src={d.qrDataUrl} style={styles.qr} />
          </View>
          <View style={styles.footer}>
            <Text>N° {d.cardNo}</Text>
            <Text>Valide jusqu&apos;au {d.expiresAt.toLocaleDateString("fr-MA")}</Text>
          </View>
        </View>
        <Text style={{ marginTop: 12, fontSize: 7, color: "#aaa" }}>
          Scannez le QR pour vérifier l&apos;authenticité et le statut actif de cette licence.
        </Text>
      </Page>
    </Document>
  );
}

/** Render the ID card to a PDF buffer (server-side). */
export function renderIdCardPdf(data: IdCardData): Promise<Buffer> {
  return renderToBuffer(<IdCardDocument {...data} />);
}
