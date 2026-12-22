import Foundation

/// Arquivo que só está na nuvem (Google Drive, Dropbox, iCloud): traz uma cópia para o Mac quando o Tempo precisa ler e solta
/// quando o ajuste dele terminou de subir, ou depois de 2 dias se não precisou de ajuste e ninguém abriu. O arquivo nunca sai da nuvem. Regra do Tulio (22/12): só nos projetos novos.
enum Nuvem {
    struct Trazido: Codable, Equatable { var path: String; var em: Double; var marca: String; var pronto: Bool? }
    private static let porDia = 3_000_000_000, sobraNoDisco = 30_000_000_000, espera: TimeInterval = 600
    private static let fila = NSLock()

    /// Quanto ainda pode baixar hoje.
    static func resta() -> Int {
        let v = UserDefaults.standard.array(forKey: "nuvemHoje") as? [Int] ?? []
        return porDia - (v.count == 2 && v[0] == dia() ? v[1] : 0)
    }
    private static func dia() -> Int { Int(Date().timeIntervalSince1970 / 86400) }

    /// Só na nuvem e o sistema baixa quando alguém lê (Google Drive, iCloud, Dropbox em CloudStorage). O Dropbox antigo, em ~/… Dropbox,
    /// só baixa pelo Finder ("Make available offline"): ali o arquivo espera.
    static func baixavel(_ path: String) -> Bool { LinksDoJob.estado(path) == .nuvem && LinksDoJob.tamanhoNoDropbox(path) == nil }

    /// Ler um byte faz a nuvem trazer o arquivo inteiro. false = passou do limite, disco cheio ou sem internet.
    static func trazer(_ path: String) -> Bool {
        guard baixavel(path) else { return LinksDoJob.estado(path) == .ok }
        fila.lock(); defer { fila.unlock() }
        let tam = ((try? FileManager.default.attributesOfItem(atPath: path))?[.size] as? NSNumber)?.intValue ?? 0, antes = resta()
        let livre = ((try? FileManager.default.attributesOfFileSystem(forPath: path))?[.systemFreeSize] as? NSNumber)?.intValue ?? 0
        guard tam <= antes, livre > tam + sobraNoDisco else { return false }
        let fim = DispatchSemaphore(value: 0)
        DispatchQueue.global(qos: .utility).async {
            if let f = FileHandle(forReadingAtPath: path) { _ = try? f.read(upToCount: 1); try? f.close() }
            fim.signal()
        }
        guard fim.wait(timeout: .now() + espera) == .success, LinksDoJob.estado(path) == .ok else { return false }
        UserDefaults.standard.set([dia(), porDia - antes + tam], forKey: "nuvemHoje")
        guardar(trazidos().filter { $0.path != path } + [Trazido(path: path, em: Date().timeIntervalSince1970, marca: LinksCopia.marcaDe(path))])
        return true
    }

    private static func trazidos() -> [Trazido] { UserDefaults.standard.data(forKey: "nuvemTrazidos").flatMap { try? JSONDecoder().decode([Trazido].self, from: $0) } ?? [] }
    private static func guardar(_ l: [Trazido]) { UserDefaults.standard.set(try? JSONEncoder().encode(l), forKey: "nuvemTrazidos") }

    /// O que fazer com cada um que trouxemos: soltar agora, ainda guardar, ou esquecer (o Tulio está usando, ou já não existe).
    static func separar(_ l: [Trazido], agora: Double, aberto: (String) -> Double?) -> (soltar: [Trazido], ficam: [Trazido]) {
        var s: [Trazido] = [], f: [Trazido] = []
        for x in l {
            guard LinksDoJob.estado(x.path) == .ok, LinksCopia.marcaDe(x.path) == x.marca, (aberto(x.path) ?? 0) <= x.em + 60 else { continue }
            if x.pronto == true || agora - x.em > 2 * 86400 { s.append(x) } else { f.append(x) }
        }
        return (s, f)
    }

    /// O Tempo terminou de ajustar o arquivo: pode voltar a ficar só na nuvem assim que subir.
    static func pronto(_ path: String) {
        fila.lock(); defer { fila.unlock() }
        guardar(trazidos().map { x in x.path == path ? Trazido(path: path, em: Date().timeIntervalSince1970, marca: LinksCopia.marcaDe(path), pronto: true) : x })
    }

    #if os(macOS)
    /// Solta só o que este app trouxe. Se a nuvem não aceitar o pedido, o arquivo continua no Mac e nada se perde.
    static func soltar(aberto: (String) -> Double?) {
        fila.lock(); defer { fila.unlock() }
        let (s, f) = separar(trazidos(), agora: Date().timeIntervalSince1970, aberto: aberto)
        // ainda subindo: o sistema recusa, e tento de novo na próxima (até uma semana)
        let ficou = s.filter { x in (try? FileManager.default.evictUbiquitousItem(at: URL(fileURLWithPath: x.path))) == nil && Date().timeIntervalSince1970 - x.em < 7 * 86400 }
        guardar(f + ficou)
    }
    #endif
}
