import { CircleGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';

export type Bodenmass = { fuss: Vector3; kante: Vector3; normale: Vector3; meter: number };

/** Peilt die vom Nutzer gewählte Wandkante auf einer zuvor beobachteten Bodenhöhe an. */
export class Bodenmessung {
  readonly grafik = new Group();
  private material = new MeshBasicMaterial({ color: 0xd9126f, depthTest: false });
  private linie = new Mesh(new PlaneGeometry(1, 1), this.material);
  private marke = new Mesh(new CircleGeometry(0.055, 32), this.material);
  private randMaterial = new MeshBasicMaterial({ color: 0xffffff, depthTest: false });
  private rand = new Mesh(new CircleGeometry(0.07, 32), this.randMaterial);
  private boden?: { y: number; zeit: number };
  mass: Bodenmass | null = null;

  constructor() {
    this.linie.rotation.x = this.marke.rotation.x = this.rand.rotation.x = -Math.PI / 2;
    this.rand.renderOrder = this.linie.renderOrder = 12;
    this.marke.renderOrder = 13;
    this.grafik.add(this.linie, this.rand, this.marke);
    this.grafik.visible = false;
  }

  merkeHoehe(y: number, zeit: number) {
    // Höhere Treffer auf Möbeln sollen eine bereits erfasste Bodenhöhe nicht ersetzen.
    if (!this.boden || zeit - this.boden.zeit > 12000 || y < this.boden.y - 0.1) {
      this.boden = { y, zeit };
    } else if (Math.abs(y - this.boden.y) < 0.1) {
      this.boden.y += (y - this.boden.y) * 0.2;
      this.boden.zeit = zeit;
    }
  }

  peile(kamera: Vector3, blick: Vector3, zeit: number, maxAbstand: number) {
    this.mass = null;
    this.grafik.visible = false;
    if (!this.boden || zeit - this.boden.zeit > 12000 || blick.y >= -0.08) return;
    const t = (this.boden.y - kamera.y) / blick.y;
    if (t <= 0) return;
    const fuss = kamera.clone();
    fuss.y = this.boden.y;
    const kante = kamera.clone().addScaledVector(blick, t);
    const meter = fuss.distanceTo(kante);
    if (meter < 0.5 || meter > maxAbstand) return;
    const normale = fuss.clone().sub(kante).setY(0).normalize();
    this.mass = { fuss, kante, normale, meter };
    this.grafik.position.copy(kante);
    this.grafik.rotation.y = Math.atan2(normale.x, normale.z);
    this.linie.scale.set(0.024, meter, 1);
    this.linie.position.z = meter / 2;
    this.grafik.visible = true;
  }

  reset() {
    this.boden = undefined;
    this.mass = null;
    this.grafik.visible = false;
  }

  dispose() {
    this.grafik.removeFromParent();
    for (const mesh of [this.linie, this.marke, this.rand]) mesh.geometry.dispose();
    this.material.dispose();
    this.randMaterial.dispose();
  }
}
