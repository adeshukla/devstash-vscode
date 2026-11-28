import { isValidServiceId, type Disposable, type ServiceProvider, type ServiceSnapshot } from "@devstack/api";
import { Emitter } from "./emitter";

/** Holds every registered service provider and tells the dashboard when anything changes. */
export class ServiceRegistry {
  private readonly providers = new Map<string, ServiceProvider>();
  private readonly statusSubs = new Map<string, Disposable>();
  private readonly changed = new Emitter<ServiceSnapshot[]>();
  readonly onDidChange = this.changed.event;

  register(provider: ServiceProvider): Disposable {
    if (!isValidServiceId(provider.id)) {
      throw new Error(`Invalid service id "${provider.id}". Use lowercase, dot-separated ids like "web-server.php".`);
    }
    if (this.providers.has(provider.id)) {
      throw new Error(`A service with id "${provider.id}" is already registered.`);
    }
    this.providers.set(provider.id, provider);
    if (provider.onDidChangeStatus) {
      this.statusSubs.set(provider.id, provider.onDidChangeStatus(() => this.emit()));
    }
    this.emit();
    return {
      dispose: () => {
        this.statusSubs.get(provider.id)?.dispose();
        this.statusSubs.delete(provider.id);
        this.providers.delete(provider.id);
        this.emit();
      },
    };
  }

  get(id: string): ServiceProvider | undefined {
    return this.providers.get(id);
  }

  all(): ServiceProvider[] {
    return [...this.providers.values()];
  }

  snapshot(): ServiceSnapshot[] {
    return this.all()
      .map((p) => ({
        id: p.id,
        label: p.label,
        category: p.category,
        ownerExtensionId: p.ownerExtensionId,
        status: safeStatus(p),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  dispose(): void {
    for (const sub of this.statusSubs.values()) sub.dispose();
    this.statusSubs.clear();
    this.providers.clear();
    this.changed.dispose();
  }

  private emit(): void {
    this.changed.fire(this.snapshot());
  }
}

function safeStatus(p: ServiceProvider): ServiceSnapshot["status"] {
  try {
    return p.status();
  } catch {
    return { state: "error", message: "This service didn't report its status." };
  }
}
