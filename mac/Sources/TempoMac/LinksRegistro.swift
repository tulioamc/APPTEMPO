import Foundation

/// Registro das cópias de links por projeto: ~/Library/Application Support/Tempo/links-job.json.
/// Tudo passa por mudar(), um de cada vez: a cópia (LinksCopia) e a troca (LinksTroca) mexem nos mesmos itens.
enum LinksRegistro {
    struct Job: Codable, Equatable { var raiz = "", ino = "", vol = ""; var itens: [LinksCopia.Item] = [] }
    struct Arquivo: Codable { var versao = 1; var jobs: [String: Job] = [:] }

    static var caminho = NSHomeDirectory() + "/Library/Application Support/Tempo/links-job.json"
    private static let fila = DispatchQueue(label: "tempo.links-registro", qos: .utility)

    static func ler() -> Arquivo { fila.sync { abrir() ?? Arquivo() } }

    /// Muda o registro de um projeto e grava. Devolve o que o bloco devolver, ou nil se o registro não abriu ou não gravou.
    /// O bloco pode demorar (copiar arquivos): nunca chamar na thread da tela, nem chamar ler() ou mudar() de dentro dele.
    @discardableResult
    static func mudar<T>(_ pid: String, _ bloco: (inout Job) -> T) -> T? {
        fila.sync {
            guard var a = abrir() else { return nil }
            var j = a.jobs[pid] ?? Job()
            let antes = j, r = bloco(&j)
            guard j != antes else { return r }
            a.jobs[pid] = j
            return gravar(a) ? r : nil
        }
    }

    /// Sem arquivo = registro vazio. Arquivo que não abre = nil: não grava por cima, para não perder o que cada cópia é.
    private static func abrir() -> Arquivo? {
        guard FileManager.default.fileExists(atPath: caminho) else { return Arquivo() }
        guard let d = FileManager.default.contents(atPath: caminho) else { return nil }
        return try? JSONDecoder().decode(Arquivo.self, from: d)
    }
    private static func gravar(_ a: Arquivo) -> Bool {
        let e = JSONEncoder(); e.outputFormatting = [.sortedKeys]
        try? FileManager.default.createDirectory(atPath: (caminho as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
        guard let d = try? e.encode(a) else { return false }
        return (try? d.write(to: URL(fileURLWithPath: caminho), options: .atomic)) != nil
    }

    // MARK: - Conferência de um job

    /// Pastas numeradas dentro da pasta do job ("1. Roteiro"). Vale o que está no disco: frente nova ou renomeada entra sozinha.
    static func frentes(_ raiz: String) -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: raiz)) ?? []).filter {
            var dir: ObjCBool = false
            return $0.range(of: "^\\d+\\s*[.)-]", options: .regularExpression) != nil && FileManager.default.fileExists(atPath: raiz + "/" + $0, isDirectory: &dir) && dir.boolValue
        }.sorted { $0.localizedStandardCompare($1) == .orderedAscending }
    }

    /// Resposta do Tulio a um item: "original" ou "copia" (os dois mudaram), "copiar" (arquivo grande) ou "deixar".
    struct Resposta { let origem: String, frente: String, inicio: String?, fim: String?, quer: String }

    /// Aplica as respostas, copia o que falta para a _links e devolve o resumo para o site.
    static func conferir(pid: String, raiz: String, ino: String, vol: String, marca: String?, respostas: [Resposta] = []) -> [String: Any] {
        let r: [String: Any]? = mudar(pid) { j in
            j.raiz = raiz; j.ino = ino; j.vol = vol
            var c = LinksCopia(raiz: raiz, frentes: frentes(raiz), marca: marca, itens: j.itens)
            for x in respostas {
                let serie = x.inicio.map { LinksDoJob.Serie(inicio: $0, fim: x.fim ?? "") }
                guard let i = c.itens.firstIndex(where: { $0.frente == x.frente && $0.origem == x.origem && $0.serie == serie }) else { continue }
                switch x.quer {
                case "original", "copia": c.resolver(origem: x.origem, frente: x.frente, serie: serie, valeOriginal: x.quer == "original")
                case "copiar": c.itens[i].liberado = true; c.itens[i].dispensado = nil
                case "deixar": c.itens[i].dispensado = true
                default: break
                }
            }
            let resumo = c.sincronizar()
            j.itens = c.itens
            let usados = c.vistos.sorted().map { c.itens[$0] }
            let abertos = usados.filter { ![.copiado, .nuvem, .fora].contains($0.estado) && $0.dispensado != true }
            return ["copiados": resumo.copiados.count, "atualizados": resumo.atualizados.count, "naoLidos": Array(resumo.naoLidos.prefix(20)),
                    "total": usados.filter { $0.estado == .copiado }.count, "esperando": usados.filter { [.nuvem, .fora].contains($0.estado) }.count,
                    "problemas": abertos.prefix(200).map { it -> [String: Any] in
                        var d: [String: Any] = ["origem": it.origem, "frente": it.frente, "estado": it.estado.rawValue, "tam": it.tamanho, "por": Array(it.usadoPor.prefix(5))]
                        if let s = it.serie { d["inicio"] = s.inicio; d["fim"] = s.fim }
                        return d
                    }]
        }
        return (r ?? ["erro": "registro"]).merging(["pid": pid]) { a, _ in a }
    }
}

#if os(macOS)
extension LinksRegistro {
    /// Pedido do site: { jobs: [{ pid, path, ino, vol, marca?: { path, ino, vol }, respostas? }] } → um resumo por job.
    static func responder(_ d: [String: Any]) -> [[String: Any]] {
        func achar(_ x: [String: Any]) -> JobPastas.Achada? {
            guard let p = x["path"] as? String, case .ok(let a) = JobPastas.seguir(path: p, ino: (x["ino"] as? String) ?? "", vol: (x["vol"] as? String) ?? "") else { return nil }
            return a
        }
        return ((d["jobs"] as? [[String: Any]]) ?? []).compactMap { x in
            guard let pid = x["pid"] as? String else { return nil }
            guard let a = achar(x) else { return ["pid": pid, "erro": "pasta"] }
            var marca: String?
            if let m = x["marca"] as? [String: Any] {
                // sem achar a pasta de marca agora, copiar levaria os logos junto: espera
                guard let b = achar(m) else { return ["pid": pid, "erro": "marca"] }
                marca = b.path
            }
            let resp = ((x["respostas"] as? [[String: Any]]) ?? []).compactMap { r -> Resposta? in
                guard let o = r["origem"] as? String, let f = r["frente"] as? String, let q = r["quer"] as? String else { return nil }
                return Resposta(origem: o, frente: f, inicio: r["inicio"] as? String, fim: r["fim"] as? String, quer: q)
            }
            return conferir(pid: pid, raiz: a.path, ino: a.ino, vol: a.vol, marca: marca, respostas: resp)
        }
    }
}
#endif
