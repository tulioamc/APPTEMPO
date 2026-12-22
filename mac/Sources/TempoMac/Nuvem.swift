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

    /// Dropbox ligado (Dropbox.swift): fala direto com a nuvem. nil = não está ligado, e o "somente online" espera.
    struct Remoto {
        var tamanho: (_ path: String) -> Int?                        // o Mac não sabe: só a nuvem
        var baixar: (_ path: String, _ para: String) -> String?      // devolve a versão que baixou
        var guardar: (_ de: String, _ para: String) -> Bool          // cópia dentro da nuvem
        var enviar: (_ local: String, _ path: String, _ versao: String) -> Bool   // por cima, só se a versão ainda for aquela
    }
    static var remoto: Remoto?

    /// "Somente online" do Dropbox que o Tempo alcança pela nuvem.
    static func remota(_ path: String) -> Bool { remoto != nil && LinksDoJob.estado(path) == .nuvem && LinksDoJob.soNoDropbox(path) }
    /// Tamanho de verdade de um "somente online" do Dropbox. nil = a nuvem não respondeu.
    static func tamanho(_ path: String) -> Int? { remota(path) ? remoto?.tamanho(path) : nil }
    private static func cabe(_ tam: Int, _ path: String) -> Bool {
        let livre = ((try? FileManager.default.attributesOfFileSystem(forPath: path))?[.systemFreeSize] as? NSNumber)?.intValue ?? 0
        return tam <= resta() && livre > tam + sobraNoDisco
    }
    private static func somar(_ tam: Int) { UserDefaults.standard.set([dia(), porDia - resta() + tam], forKey: "nuvemHoje") }

    /// Baixa uma cópia temporária do Dropbox. O arquivo no Mac continua "somente online".
    static func baixarDoDropbox(_ path: String, para: String) -> String? {
        fila.lock(); defer { fila.unlock() }
        guard remota(path), let r = remoto, let tam = r.tamanho(path), cabe(tam, path), let v = r.baixar(path, para) else { return nil }
        somar(tam)
        return v
    }
    /// Pasta temporária para um arquivo; quem pede apaga.
    static func temporaria() -> String {
        let p = NSTemporaryDirectory() + "tempo-nuvem-" + UUID().uuidString
        try? FileManager.default.createDirectory(atPath: p, withIntermediateDirectories: true)
        return p
    }
    /// Traz de vez para o Mac um link que o programa precisa abrir. Mesmo conteúdo: para o Dropbox nada mudou.
    private static func trazerDoDropbox(_ path: String) -> Bool {
        let marca = LinksCopia.marcaDe(path), t = temporaria(), x = (path as NSString).deletingLastPathComponent + "/.tempo-" + UUID().uuidString.prefix(8)
        defer { try? FileManager.default.removeItem(atPath: t); try? FileManager.default.removeItem(atPath: x) }
        guard baixarDoDropbox(path, para: t + "/a") != nil, (try? FileManager.default.copyItem(atPath: t + "/a", toPath: x)) != nil,
              LinksDoJob.estado(path) == .nuvem, LinksCopia.marcaDe(path) == marca else { return false }
        return rename(x, path) == 0
    }

    /// Vale baixar só para ler os links? PSD raramente tem link (Tulio, 22/12): acima de 100 MB não baixa.
    static func valeLer(_ path: String, _ tam: Int) -> Bool { tam <= 100_000_000 || !["psd", "psb"].contains((path as NSString).pathExtension.lowercased()) }

    /// Só na nuvem e o sistema baixa quando alguém lê (Google Drive, iCloud, Dropbox em CloudStorage). O Dropbox antigo, em ~/… Dropbox,
    /// só baixa pelo Finder ou pela conta ligada (remota).
    static func baixavel(_ path: String) -> Bool { LinksDoJob.estado(path) == .nuvem && !LinksDoJob.soNoDropbox(path) }

    /// Ler um byte faz a nuvem trazer o arquivo inteiro. false = passou do limite, disco cheio ou sem internet.
    static func trazer(_ path: String) -> Bool {
        if remota(path) { return trazerDoDropbox(path) }
        guard baixavel(path) else { return LinksDoJob.estado(path) == .ok }
        fila.lock(); defer { fila.unlock() }
        let tam = ((try? FileManager.default.attributesOfItem(atPath: path))?[.size] as? NSNumber)?.intValue ?? 0
        guard cabe(tam, path) else { return false }
        let fim = DispatchSemaphore(value: 0)
        DispatchQueue.global(qos: .utility).async {
            if let f = FileHandle(forReadingAtPath: path) { _ = try? f.read(upToCount: 1); try? f.close() }
            fim.signal()
        }
        guard fim.wait(timeout: .now() + espera) == .success, LinksDoJob.estado(path) == .ok else { return false }
        somar(tam)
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
