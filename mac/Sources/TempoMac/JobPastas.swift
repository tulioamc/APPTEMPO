import AppKit

/// Pasta do job: escolher, seguir e abrir. A pasta é reconhecida pelo número dela no disco (inode) mais o disco (UUID),
/// que não mudam quando ela é movida ou renomeada dentro do mesmo disco. O site guarda esses dados (js/job-pasta.js).
/// Aqui nada é movido, renomeado nem apagado: só leitura, e pastas vazias criadas em montar() para projetos novos.
enum JobPastas {
    struct Achada { let path: String; let ino: String; let vol: String; let volNome: String
        var dados: [String: Any] { ["path": path, "ino": ino, "vol": vol, "volNome": volNome] }
    }
    enum Resultado { case ok(Achada), fora, lixeira, sumiu }

    // MARK: - Discos

    private struct Disco { let uuid: String; let dev: dev_t; let nome: String }

    private static func texto<T>(_ campo: T) -> String {
        withUnsafeBytes(of: campo) { b in String(decoding: b.prefix { $0 != 0 }, as: UTF8.self) }
    }

    private static func disco(noMonte monte: String) -> Disco? {
        var st = stat()
        guard lstat(monte, &st) == 0 else { return nil }
        let r = try? URL(fileURLWithPath: monte).resourceValues(forKeys: [.volumeUUIDStringKey, .volumeNameKey])
        // disco sem UUID (alguns de rede): vale o ponto de montagem
        return Disco(uuid: r?.volumeUUIDString ?? "monte:" + monte, dev: st.st_dev, nome: r?.volumeName ?? (monte as NSString).lastPathComponent)
    }

    private static func discoDe(_ path: String) -> Disco? {
        var fs = statfs()
        guard statfs(path, &fs) == 0 else { return nil }
        return disco(noMonte: texto(fs.f_mntonname))
    }

    private static func discoLigado(_ uuid: String) -> Disco? {
        // MNT_NOWAIT: um disco de rede que não responde não pode segurar o Tempo
        let n = getfsstat(nil, 0, MNT_NOWAIT)
        guard n > 0 else { return nil }
        var lista: [statfs] = Array(repeating: statfs(), count: Int(n) + 4)
        let lidos = getfsstat(&lista, Int32(lista.count * MemoryLayout<statfs>.stride), MNT_NOWAIT)
        guard lidos > 0 else { return nil }
        for fs in lista.prefix(Int(lidos)) {
            if let d = disco(noMonte: texto(fs.f_mntonname)), d.uuid == uuid { return d }
        }
        return nil
    }

    // MARK: - Pasta

    /// Dados da pasta que está nesse caminho agora (nil se não existe ou não é pasta).
    static func ler(_ path: String) -> Achada? {
        var st = stat()
        guard stat(path, &st) == 0, (st.st_mode & S_IFMT) == S_IFDIR, let d = discoDe(path) else { return nil }
        return Achada(path: path, ino: String(st.st_ino), vol: d.uuid, volNome: d.nome)
    }

    /// Caminho atual de uma pasta pelo número dela no disco.
    private static func caminho(ino: String, dev: dev_t) -> String? {
        let fd = open("/.vol/\(dev)/\(ino)", O_RDONLY | O_NONBLOCK)
        guard fd >= 0 else { return nil }
        defer { close(fd) }
        var buf = [CChar](repeating: 0, count: Int(MAXPATHLEN))
        guard fcntl(fd, F_GETPATH, &buf) != -1 else { return nil }
        let p = String(cString: buf)
        let dados = "/System/Volumes/Data"
        return p.hasPrefix(dados + "/") ? String(p.dropFirst(dados.count)) : p
    }

    static func seguir(path: String, ino: String, vol: String) -> Resultado {
        let aqui = ler(path)
        if let a = aqui, a.ino == ino, a.vol == vol { return naLixeira(path) ? .lixeira : .ok(a) }
        var lixeira = false
        if !ino.isEmpty, let d = discoLigado(vol) {
            if let novo = caminho(ino: ino, dev: d.dev), let a = ler(novo), a.ino == ino {
                if naLixeira(novo) { lixeira = true } else { return .ok(a) }
            }
        } else if aqui == nil, !vol.isEmpty {
            return .fora
        }
        // o número mudou, mas existe uma pasta no mesmo lugar (ex.: a nuvem baixou de novo): continua valendo
        if let a = aqui, !naLixeira(path) { return .ok(a) }
        return lixeira ? .lixeira : .sumiu
    }

    private static func naLixeira(_ p: String) -> Bool { p.contains("/.Trash/") || p.contains("/.Trashes/") }

    /// Lista vinda do site: [{pid, path, ino, vol}] → [{pid, de, estado, path?, ino?, vol?, volNome?}].
    static func conferir(_ lista: [[String: Any]]) -> [[String: Any]] {
        lista.compactMap { x in
            guard let pid = x["pid"] as? String, let path = x["path"] as? String else { return nil }
            var r: [String: Any] = ["pid": pid, "de": path]
            switch seguir(path: path, ino: (x["ino"] as? String) ?? "", vol: (x["vol"] as? String) ?? "") {
            case .ok(let a): r["estado"] = "ok"; r.merge(a.dados) { _, novo in novo }
            case .fora: r["estado"] = "fora"
            case .lixeira: r["estado"] = "lixeira"
            case .sumiu: r["estado"] = "sumiu"
            }
            return r
        }
    }

    // MARK: - Escolha

    /// Pastas largas demais para ser de um job só (a do usuário, a raiz de um disco ou de uma nuvem).
    static func motivoRecusa(_ url: URL) -> String? {
        let p = url.standardizedFileURL.path
        let casa = FileManager.default.homeDirectoryForCurrentUser.standardizedFileURL.path
        if p == "/" || p == casa || casa.hasPrefix(p + "/") { return "Essa pasta é larga demais. Escolha a pasta do job." }
        let partes = p.split(separator: "/")
        if partes.first == "Volumes", partes.count <= 2 { return "Isso é o disco inteiro. Escolha a pasta do job dentro dele." }
        let pai = url.standardizedFileURL.deletingLastPathComponent().path
        let nome = url.lastPathComponent
        if pai == casa, ["Desktop", "Documents", "Downloads", "Library", "Movies", "Music", "Pictures", "Applications", "Public"].contains(nome) || nome.contains("Dropbox") {
            return "Essa pasta guarda vários jobs. Escolha a pasta de um job só."
        }
        if pai == casa + "/Library/CloudStorage" { return "Essa é a nuvem inteira. Escolha a pasta do job dentro dela." }
        if nome == "_MODELO JOB" { return "Esse é o modelo. Faça uma cópia para o job e escolha a cópia." }
        return nil
    }

    /// Escolheu sem querer uma das pastas de dentro do modelo (01_ABERTOS, 02_LINKS…): vale a pasta do job, um nível acima.
    static func raiz(_ url: URL) -> URL {
        let n = url.lastPathComponent.uppercased()
        return ["01_ABERTOS", "02_LINKS", "03_PREVIEW", "04_FINAL"].contains(n) ? url.deletingLastPathComponent() : url
    }

    /// Monta a pasta de um projeto novo: _Saída/_arquivado e, por frente, "1. Nome" com _links e _arquivado.
    /// Com `cliente`, também a _Arquivos do Cliente, ao lado da _Saída.
    /// Só cria pasta que falta; numa pasta que já existe, a frente com o mesmo nome (com ou sem número) é aproveitada.
    static func montar(em url: URL, frentes: [String], cliente: Bool = false) -> [String: Any] {
        let fm = FileManager.default
        func criar(_ u: URL) throws { try fm.createDirectory(at: u, withIntermediateDirectories: true) }
        func chave(_ s: String) -> String {
            s.replacingOccurrences(of: "^\\s*\\d+\\s*[.)-]\\s*", with: "", options: .regularExpression)
                .precomposedStringWithCanonicalMapping.lowercased().trimmingCharacters(in: .whitespaces)
        }
        func numero(_ s: String) -> Int { Int(s.prefix { $0.isNumber }) ?? 0 }
        do {
            try criar(url)
            let pastas = try fm.contentsOfDirectory(at: url, includingPropertiesForKeys: [.isDirectoryKey])
                .filter { (try? $0.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true }.map { $0.lastPathComponent }
            try criar(url.appendingPathComponent("_Saída").appendingPathComponent("_arquivado"))
            if cliente { try criar(url.appendingPathComponent("_Arquivos do Cliente")) }
            var proximo = (pastas.filter { $0.range(of: "^\\d+\\s*[.)-]", options: .regularExpression) != nil }.map(numero).max() ?? 0) + 1
            var nomes: [String] = []
            for f in frentes {
                let limpo = nomeDePasta(f)
                guard !limpo.isEmpty else { continue }
                var nome = pastas.first { chave($0) == chave(limpo) } ?? ""
                if nome.isEmpty { nome = "\(proximo). \(limpo)"; proximo += 1 }
                let pasta = url.appendingPathComponent(nome)
                try criar(pasta.appendingPathComponent("_links"))
                try criar(pasta.appendingPathComponent("_arquivado"))
                nomes.append(nome)
            }
            guard let a = ler(url.path) else { return ["erro": "Não consegui abrir a pasta criada."] }
            return a.dados.merging(["frentes": nomes]) { velho, _ in velho }
        } catch {
            return ["erro": "Não consegui criar a pasta aqui: \(error.localizedDescription)"]
        }
    }

    static func nomeDePasta(_ s: String) -> String {
        let t = s.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-")
            .components(separatedBy: .newlines).joined(separator: " ").trimmingCharacters(in: .whitespaces)
        return String(t.drop { $0 == "." }.prefix(120)).trimmingCharacters(in: .whitespaces)
    }

    static func dadosPara(_ escolhida: URL) -> [String: Any] {
        let url = raiz(escolhida)
        if let motivo = motivoRecusa(url) { return ["erro": motivo] }
        guard let a = ler(url.path) else { return ["erro": "Não encontrei essa pasta. Escolha de novo."] }
        return a.dados
    }

    /// Pasta existente mais próxima do caminho pedido, para o seletor abrir no lugar certo.
    static func inicio(_ path: String) -> URL? {
        guard path.hasPrefix("/") else { return nil }
        var u = URL(fileURLWithPath: path)
        while u.path != "/" {
            var dir: ObjCBool = false
            if FileManager.default.fileExists(atPath: u.path, isDirectory: &dir), dir.boolValue { return u }
            u = u.deletingLastPathComponent()
        }
        return nil
    }
}
