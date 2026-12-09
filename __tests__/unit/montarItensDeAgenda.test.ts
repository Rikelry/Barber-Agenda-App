import { describe, expect, it, jest } from "@jest/globals";

import type { IProfissionalRepository } from "@/model/datasources/IProfissionalRepository";
import type { IServicoRepository } from "@/model/datasources/IServicoRepository";
import type { IUsuarioRepository } from "@/model/datasources/IUsuarioRepository";
import type { Agendamento } from "@/model/entities/Agendamento";
import type { Profissional } from "@/model/entities/Profissional";
import type { Servico } from "@/model/entities/Servico";
import type { Usuario } from "@/model/entities/Usuario";
import { MontarItensDeAgenda } from "@/usecase/MontarItensDeAgenda";

const CRIADO_EM = "2026-12-01T10:00:00.000Z";

const USUARIO_CLIENTE: Usuario = {
  id: "u-cliente",
  name: "Ana Souza",
  email: "ana@mail.com",
  phone: "11999999999",
  passwordHash: null,
  role: "cliente",
  avatarUrl: null,
  googleId: null,
  nameEditedAt: null,
  avatarEditedAt: null,
  createdAt: CRIADO_EM,
  updatedAt: CRIADO_EM,
};

const USUARIO_PROFISSIONAL: Usuario = {
  ...USUARIO_CLIENTE,
  id: "u-prof",
  name: "Alessandro",
  email: "alessandro@mail.com",
  role: "profissional",
};

const PROFISSIONAL: Profissional = {
  id: "p1",
  userId: "u-prof",
  barbershopId: "b1",
  specialty: "Barba",
  createdAt: CRIADO_EM,
};

const SERVICO: Servico = {
  id: "s1",
  barbershopId: "b1",
  name: "Corte social",
  description: null,
  durationMinutes: 30,
  price: 50,
  createdAt: CRIADO_EM,
};

const AGENDAMENTO: Agendamento = {
  id: "a1",
  clientId: "u-cliente",
  professionalId: "p1",
  serviceId: "s1",
  barbershopId: "b1",
  date: "2026-12-03",
  startTime: "09:00:00",
  endTime: "09:30:00",
  status: "agendado",
  createdAt: CRIADO_EM,
  updatedAt: CRIADO_EM,
};

const casoCom = (opcoes: {
  usuarios?: Record<string, Usuario>;
  profissional?: Profissional | null;
  servico?: Servico | null;
} = {}) => {
  const usuarios = opcoes.usuarios ?? {};
  const buscarUsuario = jest.fn(async (id: string) => usuarios[id] ?? null);
  const buscarProfissional = jest.fn(async () => opcoes.profissional ?? null);
  const buscarServico = jest.fn(async () => opcoes.servico ?? null);
  const usuarioRepository = { buscarPorId: buscarUsuario } as unknown as IUsuarioRepository;
  const profissionalRepository = { buscarPorIdGlobal: buscarProfissional } as unknown as IProfissionalRepository;
  const servicoRepository = { buscarPorId: buscarServico } as unknown as IServicoRepository;
  return {
    caso: new MontarItensDeAgenda(profissionalRepository, servicoRepository, usuarioRepository),
    buscarUsuario,
  };
};

describe("MontarItensDeAgenda", () => {
  it("junta nome do cliente, do profissional e do serviço, cortando os segundos", async () => {
    const { caso } = casoCom({
      usuarios: { "u-cliente": USUARIO_CLIENTE, "u-prof": USUARIO_PROFISSIONAL },
      profissional: PROFISSIONAL,
      servico: SERVICO,
    });

    const itens = await caso.executar([AGENDAMENTO]);

    expect(itens).toEqual([
      {
        id: "a1",
        barbershopId: "b1",
        status: "agendado",
        client: { id: "u-cliente", name: "Ana Souza", phone: "11999999999" },
        professional: { id: "p1", name: "Alessandro" },
        service: { id: "s1", name: "Corte social", duration: 30 },
        date: "2026-12-03",
        startTime: "09:00",
        endTime: "09:30",
        rejectionReason: null,
        proposal: null,
        createdAt: CRIADO_EM,
      },
    ]);
  });

  it("deixa em branco o que não foi encontrado e não busca o usuário do profissional inexistente", async () => {
    const { caso, buscarUsuario } = casoCom();

    const itens = await caso.executar([AGENDAMENTO]);
    const item = itens[0];

    expect(item.client).toEqual({ id: "u-cliente", name: "", phone: "" });
    expect(item.professional).toEqual({ id: "p1", name: "" });
    expect(item.service).toEqual({ id: "s1", name: "", duration: 0 });
    // Só o cliente foi buscado: sem profissional, o usuário dele nem é consultado.
    expect(buscarUsuario).toHaveBeenCalledTimes(1);
    expect(buscarUsuario).toHaveBeenCalledWith("u-cliente");
  });

  it("deixa o profissional sem nome quando o vínculo existe mas o usuário não é encontrado", async () => {
    const { caso } = casoCom({ profissional: PROFISSIONAL });

    const itens = await caso.executar([AGENDAMENTO]);

    expect(itens[0].professional).toEqual({ id: "p1", name: "" });
  });

  it("devolve lista vazia quando não há agendamentos", async () => {
    const { caso } = casoCom();
    expect(await caso.executar([])).toEqual([]);
  });

  it("preenche a proposta quando o status aguarda o cliente", async () => {
    const { caso } = casoCom({
      usuarios: { "u-cliente": USUARIO_CLIENTE, "u-prof": USUARIO_PROFISSIONAL },
      profissional: PROFISSIONAL,
      servico: SERVICO,
    });
    const aguardando: Agendamento = {
      ...AGENDAMENTO,
      status: "aguardando_cliente",
      proposedDate: "2026-12-04",
      proposedStartTime: "10:00:00",
      proposedEndTime: "10:30:00",
    };

    const itens = await caso.executar([aguardando]);

    expect(itens[0].proposal).toEqual({ date: "2026-12-04", startTime: "10:00", endTime: "10:30" });
  });

  it("repassa o motivo quando o agendamento foi recusado", async () => {
    const { caso } = casoCom();
    const recusado: Agendamento = { ...AGENDAMENTO, status: "recusado", rejectionReason: "sem vaga" };

    const itens = await caso.executar([recusado]);

    expect(itens[0].rejectionReason).toBe("sem vaga");
  });
});
